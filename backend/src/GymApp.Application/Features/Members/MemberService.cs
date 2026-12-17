using System.Linq.Expressions;
using AutoMapper;
using AutoMapper.QueryableExtensions;
using GymApp.Application.Common.Exceptions;
using GymApp.Application.Common.Helpers;
using GymApp.Application.Common.Interfaces;
using GymApp.Application.Common.Models;
using GymApp.Application.Common.Services;
using GymApp.Domain.Common;
using GymApp.Domain.Entities;
using GymApp.Domain.Enums;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace GymApp.Application.Features.Members;

public interface IMemberService
{
    Task<PagedResult<MemberListDto>> GetAllAsync(MemberQuery query, CancellationToken ct = default);
    Task<MemberDetailDto> GetByIdAsync(int id, CancellationToken ct = default);
    Task<List<LookupDto>> GetLookupAsync(string? search, CancellationToken ct = default);
    Task<MemberDetailDto> CreateAsync(CreateMemberRequest request, CancellationToken ct = default);
    Task<MemberDetailDto> UpdateAsync(int id, UpdateMemberRequest request, CancellationToken ct = default);
    Task SetActiveAsync(int id, bool isActive, CancellationToken ct = default);
    Task AssignTrainerAsync(int id, int? trainerId, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
    Task<MemberDetailDto> GetMyProfileAsync(CancellationToken ct = default);
    Task<MemberDetailDto> UpdateMyProfileAsync(UpdateMyProfileRequest request, CancellationToken ct = default);
}

public class MemberService(
    IUnitOfWork uow,
    IMapper mapper,
    UserManager<ApplicationUser> userManager,
    IFileStorageService files,
    IDateTimeProvider clock,
    ICurrentProfileService profile) : IMemberService
{
    private static readonly Dictionary<string, Expression<Func<MemberProfile, object>>> SortMap = new()
    {
        ["name"] = m => m.User.FirstName,
        ["email"] = m => m.User.Email!,
        ["joinedat"] = m => m.User.CreatedAt,
        ["trainer"] = m => m.AssignedTrainer!.User.FirstName,
    };

    public async Task<PagedResult<MemberListDto>> GetAllAsync(MemberQuery q, CancellationToken ct = default)
    {
        var today = clock.Today;
        var query = uow.Members.QueryNoTracking();

        if (q.TrainerId.HasValue) query = query.Where(m => m.AssignedTrainerId == q.TrainerId);
        if (q.IsActive.HasValue) query = query.Where(m => m.User.IsActive == q.IsActive);
        if (!string.IsNullOrWhiteSpace(q.Search))
        {
            var s = q.Search.Trim();
            query = query.Where(m => m.User.FirstName.Contains(s) || m.User.LastName.Contains(s) ||
                                     m.User.Email!.Contains(s) || (m.User.PhoneNumber != null && m.User.PhoneNumber.Contains(s)));
        }

        query = q.MembershipState switch
        {
            MembershipState.Active => query.Where(m => m.Subscriptions.Any(x =>
                x.Status == SubscriptionStatus.Active && x.StartDate <= today && x.EndDate >= today)),
            MembershipState.Pending => query.Where(m =>
                !m.Subscriptions.Any(x => x.Status == SubscriptionStatus.Active && x.StartDate <= today && x.EndDate >= today) &&
                m.Subscriptions.Any(x => x.Status == SubscriptionStatus.Pending)),
            MembershipState.Expired => query.Where(m =>
                m.Subscriptions.Any() &&
                !m.Subscriptions.Any(x => x.Status == SubscriptionStatus.Pending ||
                                          (x.Status == SubscriptionStatus.Active && x.StartDate <= today && x.EndDate >= today))),
            MembershipState.None => query.Where(m => !m.Subscriptions.Any()),
            _ => query
        };

        return await query.ApplySort(q, SortMap, m => m.User.CreatedAt, defaultDescending: true)
            .ProjectTo<MemberListDto>(mapper.ConfigurationProvider, new { today })
            .ToPagedResultAsync(q, ct);
    }

    public async Task<MemberDetailDto> GetByIdAsync(int id, CancellationToken ct = default)
    {
        await profile.EnsureCanAccessMemberAsync(id, ct);
        return await LoadDetailAsync(id, ct);
    }

    public Task<List<LookupDto>> GetLookupAsync(string? search, CancellationToken ct = default)
    {
        var query = uow.Members.QueryNoTracking().Where(m => m.User.IsActive);
        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(m => m.User.FirstName.Contains(search) || m.User.LastName.Contains(search) || m.User.Email!.Contains(search));

        return query.OrderBy(m => m.User.FirstName).Take(50)
            .Select(m => new LookupDto(m.Id, m.User.FirstName + " " + m.User.LastName + " (" + m.User.Email + ")"))
            .ToListAsync(ct);
    }

    public async Task<MemberDetailDto> CreateAsync(CreateMemberRequest request, CancellationToken ct = default)
    {
        if (await userManager.FindByEmailAsync(request.Email) != null)
            throw new ConflictException("An account with this email already exists.");
        await EnsureTrainerExistsAsync(request.AssignedTrainerId, ct);

        var member = mapper.Map<MemberProfile>(request);

        await uow.ExecuteInTransactionAsync(async token =>
        {
            var user = new ApplicationUser
            {
                UserName = request.Email,
                Email = request.Email,
                EmailConfirmed = true,
                FirstName = request.FirstName.Trim(),
                LastName = request.LastName.Trim(),
                PhoneNumber = request.PhoneNumber
            };
            var result = await userManager.CreateAsync(user, request.Password);
            if (!result.Succeeded) throw IdentityErrors.ToValidation(result);
            var roleResult = await userManager.AddToRoleAsync(user, Roles.Member);
            if (!roleResult.Succeeded) throw IdentityErrors.ToValidation(roleResult);

            member.UserId = user.Id;
            await uow.Members.AddAsync(member, token);
            await uow.SaveChangesAsync(token);
        }, ct);

        return await LoadDetailAsync(member.Id, ct);
    }

    public async Task<MemberDetailDto> UpdateAsync(int id, UpdateMemberRequest request, CancellationToken ct = default)
    {
        var member = await LoadTrackedAsync(id, ct);
        await EnsureTrainerExistsAsync(request.AssignedTrainerId, ct);

        mapper.Map(request, member);
        member.User.FirstName = request.FirstName.Trim();
        member.User.LastName = request.LastName.Trim();
        member.User.PhoneNumber = request.PhoneNumber;

        if (member.User.IsActive && !request.IsActive) await RevokeTokensAsync(member.UserId, ct);
        member.User.IsActive = request.IsActive;

        await uow.SaveChangesAsync(ct);
        return await LoadDetailAsync(id, ct);
    }

    public async Task SetActiveAsync(int id, bool isActive, CancellationToken ct = default)
    {
        var member = await LoadTrackedAsync(id, ct);
        if (member.User.IsActive && !isActive) await RevokeTokensAsync(member.UserId, ct);
        member.User.IsActive = isActive;
        await uow.SaveChangesAsync(ct);
    }

    public async Task AssignTrainerAsync(int id, int? trainerId, CancellationToken ct = default)
    {
        var member = await uow.Members.GetByIdAsync(id, ct) ?? throw new NotFoundException("Member", id);
        await EnsureTrainerExistsAsync(trainerId, ct);
        member.AssignedTrainerId = trainerId;
        await uow.SaveChangesAsync(ct);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var member = await LoadTrackedAsync(id, ct);
        var photos = await uow.ProgressEntries.QueryNoTracking()
            .Where(p => p.MemberProfileId == id && p.PhotoUrl != null).Select(p => p.PhotoUrl!).ToListAsync(ct);
        photos.Add(member.User.ProfileImageUrl ?? string.Empty);

        // Deleting the user cascades to the profile, subscriptions, payments, plans, bookings and progress.
        // (EF clears the member.User navigation afterwards, so file URLs are captured first.)
        var result = await userManager.DeleteAsync(member.User);
        if (!result.Succeeded) throw IdentityErrors.ToValidation(result);

        foreach (var photo in photos) files.Delete(photo);
    }

    public async Task<MemberDetailDto> GetMyProfileAsync(CancellationToken ct = default) =>
        await LoadDetailAsync(await profile.GetMemberProfileIdAsync(ct), ct);

    public async Task<MemberDetailDto> UpdateMyProfileAsync(UpdateMyProfileRequest request, CancellationToken ct = default)
    {
        var id = await profile.GetMemberProfileIdAsync(ct);
        var member = await LoadTrackedAsync(id, ct);

        mapper.Map(request, member);
        member.User.FirstName = request.FirstName.Trim();
        member.User.LastName = request.LastName.Trim();
        member.User.PhoneNumber = request.PhoneNumber;
        files.DeleteIfReplaced(member.User.ProfileImageUrl, request.ProfileImageUrl);
        member.User.ProfileImageUrl = request.ProfileImageUrl;

        await uow.SaveChangesAsync(ct);
        return await LoadDetailAsync(id, ct);
    }

    // ------------------------------------------------------------------ helpers

    private async Task<MemberDetailDto> LoadDetailAsync(int id, CancellationToken ct)
    {
        var today = clock.Today;
        var dto = await uow.Members.QueryNoTracking().Where(m => m.Id == id)
            .ProjectTo<MemberDetailDto>(mapper.ConfigurationProvider, new { today })
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Member", id);

        if (dto.DateOfBirth is { } dob)
        {
            var age = today.Year - dob.Year;
            if (dob > today.AddYears(-age)) age--;
            dto.Age = age;
        }
        return dto;
    }

    private async Task<MemberProfile> LoadTrackedAsync(int id, CancellationToken ct) =>
        await uow.Members.Query().Include(m => m.User).FirstOrDefaultAsync(m => m.Id == id, ct)
        ?? throw new NotFoundException("Member", id);

    private async Task EnsureTrainerExistsAsync(int? trainerId, CancellationToken ct)
    {
        if (trainerId.HasValue && !await uow.Trainers.AnyAsync(t => t.Id == trainerId && t.IsActive, ct))
            throw new ValidationException("assignedTrainerId", "Selected trainer does not exist or is inactive.");
    }

    private async Task RevokeTokensAsync(string userId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var tokens = await uow.RefreshTokens.Query()
            .Where(t => t.UserId == userId && t.RevokedAt == null && t.ExpiresAt > now).ToListAsync(ct);
        foreach (var t in tokens) t.RevokedAt = now;
    }
}
