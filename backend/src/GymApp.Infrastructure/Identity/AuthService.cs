using System.Net;
using System.Text;
using GymApp.Application.Common;
using GymApp.Application.Common.Exceptions;
using GymApp.Application.Common.Interfaces;
using GymApp.Application.Features.Auth;
using GymApp.Domain.Common;
using GymApp.Domain.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymApp.Infrastructure.Identity;

public class AuthService(
    UserManager<ApplicationUser> userManager,
    IUnitOfWork uow,
    ITokenService tokenService,
    IEmailService emailService,
    ICurrentUserService currentUser,
    IOptions<ClientAppSettings> clientOptions,
    ILogger<AuthService> logger) : IAuthService
{
    public async Task<AuthResponse> RegisterAsync(RegisterRequest request, CancellationToken ct = default)
    {
        if (await userManager.FindByEmailAsync(request.Email) != null)
            throw new ConflictException("An account with this email already exists.");

        var user = new ApplicationUser
        {
            UserName = request.Email,
            Email = request.Email,
            FirstName = request.FirstName.Trim(),
            LastName = request.LastName.Trim(),
            PhoneNumber = request.PhoneNumber
        };

        await uow.ExecuteInTransactionAsync(async token =>
        {
            var result = await userManager.CreateAsync(user, request.Password);
            if (!result.Succeeded) throw ToValidationException(result);

            var roleResult = await userManager.AddToRoleAsync(user, Roles.Member);
            if (!roleResult.Succeeded) throw ToValidationException(roleResult);

            await uow.Members.AddAsync(new MemberProfile { UserId = user.Id }, token);
            await uow.SaveChangesAsync(token);
        }, ct);

        return await IssueTokensAsync(user, ct);
    }

    public async Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct = default)
    {
        var user = await userManager.FindByEmailAsync(request.Email);
        if (user == null) throw new UnauthorizedException("Invalid email or password.");

        if (!user.IsActive) throw new UnauthorizedException("Your account has been deactivated. Please contact the gym.");

        if (await userManager.IsLockedOutAsync(user))
            throw new UnauthorizedException("Account locked due to too many failed attempts. Try again later.");

        if (!await userManager.CheckPasswordAsync(user, request.Password))
        {
            await userManager.AccessFailedAsync(user);
            throw new UnauthorizedException("Invalid email or password.");
        }

        await userManager.ResetAccessFailedCountAsync(user);
        await RemoveStaleRefreshTokensAsync(user.Id, ct);
        return await IssueTokensAsync(user, ct);
    }

    public async Task<AuthResponse> RefreshTokenAsync(string refreshToken, CancellationToken ct = default)
    {
        var hash = tokenService.HashToken(refreshToken);
        var stored = await uow.RefreshTokens.Query()
            .Include(t => t.User)
            .FirstOrDefaultAsync(t => t.Token == hash, ct)
            ?? throw new UnauthorizedException("Invalid refresh token.");

        if (stored.IsRevoked)
        {
            // Token reuse detected: a revoked token was presented again. Revoke every active token of
            // this user so a stolen token family can no longer be used.
            logger.LogWarning("Refresh token reuse detected for user {UserId}", stored.UserId);
            await RevokeAllUserTokensAsync(stored.UserId, ct);
            throw new UnauthorizedException("Invalid refresh token.");
        }

        if (stored.IsExpired) throw new UnauthorizedException("Refresh token expired.");
        if (!stored.User.IsActive) throw new UnauthorizedException("Your account has been deactivated.");

        var (raw, newHash, expiresAt) = tokenService.CreateRefreshToken();
        stored.RevokedAt = DateTime.UtcNow;
        stored.ReplacedByToken = newHash;

        await uow.RefreshTokens.AddAsync(new RefreshToken
        {
            Token = newHash,
            ExpiresAt = expiresAt,
            UserId = stored.UserId,
            CreatedByIp = currentUser.IpAddress
        }, ct);
        await uow.SaveChangesAsync(ct);

        return await BuildResponseAsync(stored.User, raw, expiresAt, ct);
    }

    public async Task RevokeRefreshTokenAsync(string refreshToken, CancellationToken ct = default)
    {
        var hash = tokenService.HashToken(refreshToken);
        var stored = await uow.RefreshTokens.FirstOrDefaultAsync(t => t.Token == hash, ct);
        if (stored is { IsActive: true })
        {
            stored.RevokedAt = DateTime.UtcNow;
            await uow.SaveChangesAsync(ct);
        }
    }

    public async Task ForgotPasswordAsync(ForgotPasswordRequest request, CancellationToken ct = default)
    {
        var user = await userManager.FindByEmailAsync(request.Email);

        // Always succeed silently so the endpoint cannot be used to discover registered emails.
        if (user == null || !user.IsActive) return;

        var token = await userManager.GeneratePasswordResetTokenAsync(user);
        var encoded = Base64UrlEncoder.Encode(token);
        var link = $"{clientOptions.Value.BaseUrl.TrimEnd('/')}/auth/reset-password" +
                   $"?email={WebUtility.UrlEncode(user.Email)}&token={encoded}";

        var body = $"""
            <div style="font-family:Arial,sans-serif">
              <h2>Reset your password</h2>
              <p>Hi {WebUtility.HtmlEncode(user.FirstName)},</p>
              <p>We received a request to reset your IronForge Gym password. Click the button below to choose a new one:</p>
              <p><a href="{link}" style="background:#e10600;color:#fff;padding:12px 20px;text-decoration:none;border-radius:4px">Reset password</a></p>
              <p>If you did not request this, you can safely ignore this email.</p>
            </div>
            """;

        await emailService.SendAsync(user.Email!, "Reset your password", body, ct);
    }

    public async Task ResetPasswordAsync(ResetPasswordRequest request, CancellationToken ct = default)
    {
        var user = await userManager.FindByEmailAsync(request.Email)
                   ?? throw new BadRequestException("Invalid or expired reset link.");

        string token;
        try
        {
            token = Base64UrlEncoder.Decode(request.Token);
        }
        catch (Exception ex) when (ex is FormatException or ArgumentException)
        {
            throw new BadRequestException("Invalid or expired reset link.");
        }

        var result = await userManager.ResetPasswordAsync(user, token, request.NewPassword);
        if (!result.Succeeded)
        {
            if (result.Errors.Any(e => e.Code == "InvalidToken"))
                throw new BadRequestException("Invalid or expired reset link.");
            throw ToValidationException(result);
        }

        await userManager.ResetAccessFailedCountAsync(user);
        await userManager.SetLockoutEndDateAsync(user, null);
        await RevokeAllUserTokensAsync(user.Id, ct);
    }

    public async Task ChangePasswordAsync(string userId, ChangePasswordRequest request, CancellationToken ct = default)
    {
        var user = await userManager.FindByIdAsync(userId) ?? throw new NotFoundException("User", userId);
        var result = await userManager.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!result.Succeeded)
        {
            if (result.Errors.Any(e => e.Code == "PasswordMismatch"))
                throw new ValidationException("currentPassword", "Current password is incorrect.");
            throw ToValidationException(result);
        }
    }

    public async Task<UserDto> GetCurrentUserAsync(string userId, CancellationToken ct = default)
    {
        var user = await userManager.FindByIdAsync(userId) ?? throw new NotFoundException("User", userId);
        return await BuildUserDtoAsync(user, ct);
    }

    // ----------------------------------------------------------------- helpers

    private async Task<AuthResponse> IssueTokensAsync(ApplicationUser user, CancellationToken ct)
    {
        var (raw, hash, expiresAt) = tokenService.CreateRefreshToken();
        await uow.RefreshTokens.AddAsync(new RefreshToken
        {
            Token = hash,
            ExpiresAt = expiresAt,
            UserId = user.Id,
            CreatedByIp = currentUser.IpAddress
        }, ct);
        await uow.SaveChangesAsync(ct);

        return await BuildResponseAsync(user, raw, expiresAt, ct);
    }

    private async Task<AuthResponse> BuildResponseAsync(ApplicationUser user, string rawRefresh, DateTime refreshExpires, CancellationToken ct)
    {
        var dto = await BuildUserDtoAsync(user, ct);
        var (access, accessExpires) = tokenService.CreateAccessToken(user, dto.Roles);
        return new AuthResponse
        {
            AccessToken = access,
            AccessTokenExpiresAt = accessExpires,
            RefreshToken = rawRefresh,
            RefreshTokenExpiresAt = refreshExpires,
            User = dto
        };
    }

    private async Task<UserDto> BuildUserDtoAsync(ApplicationUser user, CancellationToken ct)
    {
        var roles = await userManager.GetRolesAsync(user);
        var memberId = await uow.Members.QueryNoTracking()
            .Where(m => m.UserId == user.Id).Select(m => (int?)m.Id).FirstOrDefaultAsync(ct);
        var trainerId = await uow.Trainers.QueryNoTracking()
            .Where(t => t.UserId == user.Id).Select(t => (int?)t.Id).FirstOrDefaultAsync(ct);

        return new UserDto
        {
            Id = user.Id,
            Email = user.Email ?? string.Empty,
            FirstName = user.FirstName,
            LastName = user.LastName,
            FullName = user.FullName,
            PhoneNumber = user.PhoneNumber,
            ProfileImageUrl = user.ProfileImageUrl,
            Roles = roles,
            MemberProfileId = memberId,
            TrainerId = trainerId
        };
    }

    private async Task RevokeAllUserTokensAsync(string userId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var active = await uow.RefreshTokens.Query()
            .Where(t => t.UserId == userId && t.RevokedAt == null && t.ExpiresAt > now)
            .ToListAsync(ct);
        foreach (var t in active) t.RevokedAt = now;
        await uow.SaveChangesAsync(ct);
    }

    /// <summary>Keeps the token table small by deleting tokens that expired/revoked more than 30 days ago.</summary>
    private async Task RemoveStaleRefreshTokensAsync(string userId, CancellationToken ct)
    {
        var cutoff = DateTime.UtcNow.AddDays(-30);
        var stale = await uow.RefreshTokens.Query()
            .Where(t => t.UserId == userId && (t.ExpiresAt < cutoff || (t.RevokedAt != null && t.RevokedAt < cutoff)))
            .ToListAsync(ct);
        if (stale.Count > 0) uow.RefreshTokens.RemoveRange(stale);
    }

    private static ValidationException ToValidationException(IdentityResult result) =>
        new(result.Errors
            .GroupBy(e => e.Code.Contains("Password") ? "password" : e.Code.Contains("Email") ? "email" : "general")
            .ToDictionary(g => g.Key, g => g.Select(e => e.Description).ToArray()));
}
