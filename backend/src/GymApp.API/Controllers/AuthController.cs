using GymApp.Application.Common.Models;
using GymApp.Application.Features.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace GymApp.API.Controllers;

[EnableRateLimiting("auth")]
public class AuthController(IAuthService authService) : BaseApiController
{
    /// <summary>Registers a new member account and signs them in.</summary>
    [HttpPost("register")]
    public async Task<ActionResult<ApiResponse<AuthResponse>>> Register(RegisterRequest request, CancellationToken ct) =>
        OkResponse(await authService.RegisterAsync(request, ct), "Account created successfully.");

    [HttpPost("login")]
    public async Task<ActionResult<ApiResponse<AuthResponse>>> Login(LoginRequest request, CancellationToken ct) =>
        OkResponse(await authService.LoginAsync(request, ct), "Logged in successfully.");

    /// <summary>Exchanges a valid refresh token for a new access + refresh token pair (rotation).</summary>
    [HttpPost("refresh-token")]
    public async Task<ActionResult<ApiResponse<AuthResponse>>> Refresh(RefreshTokenRequest request, CancellationToken ct) =>
        OkResponse(await authService.RefreshTokenAsync(request.RefreshToken, ct));

    [HttpPost("logout")]
    public async Task<ActionResult<ApiResponse>> Logout(RefreshTokenRequest request, CancellationToken ct)
    {
        await authService.RevokeRefreshTokenAsync(request.RefreshToken, ct);
        return OkMessage("Logged out.");
    }

    [HttpPost("forgot-password")]
    public async Task<ActionResult<ApiResponse>> ForgotPassword(ForgotPasswordRequest request, CancellationToken ct)
    {
        await authService.ForgotPasswordAsync(request, ct);
        return OkMessage("If an account exists for this email, a password reset link has been sent.");
    }

    [HttpPost("reset-password")]
    public async Task<ActionResult<ApiResponse>> ResetPassword(ResetPasswordRequest request, CancellationToken ct)
    {
        await authService.ResetPasswordAsync(request, ct);
        return OkMessage("Your password has been reset. You can now log in.");
    }

    [Authorize]
    [HttpPost("change-password")]
    public async Task<ActionResult<ApiResponse>> ChangePassword(ChangePasswordRequest request, CancellationToken ct)
    {
        await authService.ChangePasswordAsync(CurrentUserId, request, ct);
        return OkMessage("Password changed successfully.");
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<ApiResponse<UserDto>>> Me(CancellationToken ct) =>
        OkResponse(await authService.GetCurrentUserAsync(CurrentUserId, ct));
}
