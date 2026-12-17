using GymApp.Application.Common.Exceptions;
using GymApp.Application.Common.Interfaces;
using GymApp.Domain.Common;
using Microsoft.EntityFrameworkCore;

namespace GymApp.Application.Common.Services;

/// <summary>
/// Resolves the member / trainer profile of the signed-in user and enforces
/// resource-level access rules (a trainer may only access their assigned members).
/// </summary>
public interface ICurrentProfileService
{
    string UserId { get; }
    bool IsAdmin { get; }
    bool IsTrainer { get; }
    bool IsMember { get; }

    Task<int> GetMemberProfileIdAsync(CancellationToken ct = default);
    Task<int> GetTrainerIdAsync(CancellationToken ct = default);

    /// <summary>Admin: any member. Trainer: assigned members only. Member: themselves only.</summary>
    Task EnsureCanAccessMemberAsync(int memberProfileId, CancellationToken ct = default);
}

public class CurrentProfileService(ICurrentUserService currentUser, IUnitOfWork uow) : ICurrentProfileService
{
    private int? _memberId;
    private int? _trainerId;

    public string UserId => currentUser.UserId ?? throw new UnauthorizedException();
    public bool IsAdmin => currentUser.IsInRole(Roles.Admin);
    public bool IsTrainer => currentUser.IsInRole(Roles.Trainer);
    public bool IsMember => currentUser.IsInRole(Roles.Member);

    public async Task<int> GetMemberProfileIdAsync(CancellationToken ct = default)
    {
        if (_memberId.HasValue) return _memberId.Value;
        var userId = UserId;
        _memberId = await uow.Members.QueryNoTracking()
            .Where(m => m.UserId == userId).Select(m => (int?)m.Id).FirstOrDefaultAsync(ct)
            ?? throw new ForbiddenException("A member profile is required for this action.");
        return _memberId.Value;
    }

    public async Task<int> GetTrainerIdAsync(CancellationToken ct = default)
    {
        if (_trainerId.HasValue) return _trainerId.Value;
        var userId = UserId;
        _trainerId = await uow.Trainers.QueryNoTracking()
            .Where(t => t.UserId == userId).Select(t => (int?)t.Id).FirstOrDefaultAsync(ct)
            ?? throw new ForbiddenException("A trainer profile is required for this action.");
        return _trainerId.Value;
    }

    public async Task EnsureCanAccessMemberAsync(int memberProfileId, CancellationToken ct = default)
    {
        var member = await uow.Members.QueryNoTracking()
            .Where(m => m.Id == memberProfileId)
            .Select(m => new { m.Id, m.AssignedTrainerId })
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Member", memberProfileId);

        if (IsAdmin) return;

        if (IsTrainer && member.AssignedTrainerId == await GetTrainerIdAsync(ct)) return;

        if (IsMember && member.Id == await GetMemberProfileIdAsync(ct)) return;

        throw new ForbiddenException();
    }
}
