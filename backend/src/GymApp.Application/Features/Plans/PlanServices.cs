using AutoMapper;
using AutoMapper.QueryableExtensions;
using GymApp.Application.Common.Exceptions;
using GymApp.Application.Common.Interfaces;
using GymApp.Application.Common.Models;
using GymApp.Application.Common.Services;
using GymApp.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace GymApp.Application.Features.Plans;

public class PlanQuery : QueryParameters
{
    public int? MemberProfileId { get; set; }
    public bool? IsActive { get; set; }
}

/// <summary>Shared authorization logic for workout & nutrition plans.</summary>
internal static class PlanAccess
{
    /// <summary>
    /// Returns the trainer id that will own the plan. Trainers may only create plans for their
    /// assigned members (as themselves); admins may choose the trainer or default to the assigned one.
    /// </summary>
    public static async Task<int> ResolveOwnerTrainerAsync(
        IUnitOfWork uow, ICurrentProfileService profile, int memberProfileId, int? requestedTrainerId, CancellationToken ct)
    {
        var member = await uow.Members.QueryNoTracking()
            .Where(m => m.Id == memberProfileId)
            .Select(m => new { m.AssignedTrainerId })
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Member", memberProfileId);

        if (profile.IsAdmin)
        {
            var trainerId = requestedTrainerId ?? member.AssignedTrainerId
                ?? throw new ValidationException("trainerId", "Select a trainer (the member has no assigned trainer).");
            if (!await uow.Trainers.AnyAsync(t => t.Id == trainerId, ct))
                throw new ValidationException("trainerId", "Selected trainer does not exist.");
            return trainerId;
        }

        var myTrainerId = await profile.GetTrainerIdAsync(ct);
        if (member.AssignedTrainerId != myTrainerId)
            throw new ForbiddenException("You can only manage plans for members assigned to you.");
        return myTrainerId;
    }

    /// <summary>Restricts a plan query to what the current user may see.</summary>
    public static async Task<IQueryable<T>> ScopeAsync<T>(IQueryable<T> query, ICurrentProfileService profile,
        System.Linq.Expressions.Expression<Func<T, int?>> assignedTrainerSelector, CancellationToken ct)
    {
        if (profile.IsAdmin) return query;
        var trainerId = await profile.GetTrainerIdAsync(ct);
        var param = assignedTrainerSelector.Parameters[0];
        var body = System.Linq.Expressions.Expression.Equal(assignedTrainerSelector.Body,
            System.Linq.Expressions.Expression.Constant((int?)trainerId, typeof(int?)));
        return query.Where(System.Linq.Expressions.Expression.Lambda<Func<T, bool>>(body, param));
    }
}

// ================================================================== Workout plans

public interface IWorkoutPlanService
{
    Task<WorkoutPlanDto?> GetMyActiveAsync(CancellationToken ct = default);
    Task<TodayWorkoutDto> GetMyTodayAsync(CancellationToken ct = default);
    Task<PagedResult<WorkoutPlanSummaryDto>> GetAllAsync(PlanQuery query, CancellationToken ct = default);
    Task<WorkoutPlanDto> GetByIdAsync(int id, CancellationToken ct = default);
    Task<WorkoutPlanDto> CreateAsync(UpsertWorkoutPlanRequest request, CancellationToken ct = default);
    Task<WorkoutPlanDto> UpdateAsync(int id, UpsertWorkoutPlanRequest request, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class WorkoutPlanService(IUnitOfWork uow, IMapper mapper, ICurrentProfileService profile, IDateTimeProvider clock)
    : IWorkoutPlanService
{
    public async Task<WorkoutPlanDto?> GetMyActiveAsync(CancellationToken ct = default)
    {
        var memberId = await profile.GetMemberProfileIdAsync(ct);
        return await uow.WorkoutPlans.QueryNoTracking()
            .Where(p => p.MemberProfileId == memberId && p.IsActive)
            .OrderByDescending(p => p.StartDate).ThenByDescending(p => p.Id)
            .ProjectTo<WorkoutPlanDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(ct);
    }

    public async Task<TodayWorkoutDto> GetMyTodayAsync(CancellationToken ct = default)
    {
        var today = clock.Today;
        var plan = await GetMyActiveAsync(ct);
        return new TodayWorkoutDto
        {
            Date = today,
            DayOfWeek = today.DayOfWeek,
            HasPlan = plan != null,
            WorkoutPlanId = plan?.Id,
            PlanTitle = plan?.Title,
            Day = plan?.Days.FirstOrDefault(d => d.DayOfWeek == today.DayOfWeek)
        };
    }

    public async Task<PagedResult<WorkoutPlanSummaryDto>> GetAllAsync(PlanQuery q, CancellationToken ct = default)
    {
        var query = await PlanAccess.ScopeAsync(uow.WorkoutPlans.QueryNoTracking(), profile, p => p.MemberProfile.AssignedTrainerId, ct);
        if (q.MemberProfileId.HasValue) query = query.Where(p => p.MemberProfileId == q.MemberProfileId);
        if (q.IsActive.HasValue) query = query.Where(p => p.IsActive == q.IsActive);
        if (!string.IsNullOrWhiteSpace(q.Search))
            query = query.Where(p => p.Title.Contains(q.Search) || p.MemberProfile.User.FirstName.Contains(q.Search) ||
                                     p.MemberProfile.User.LastName.Contains(q.Search));

        return await query.OrderByDescending(p => p.IsActive).ThenByDescending(p => p.StartDate)
            .ProjectTo<WorkoutPlanSummaryDto>(mapper.ConfigurationProvider)
            .ToPagedResultAsync(q, ct);
    }

    public async Task<WorkoutPlanDto> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var dto = await uow.WorkoutPlans.QueryNoTracking().Where(p => p.Id == id)
            .ProjectTo<WorkoutPlanDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Workout plan", id);
        await profile.EnsureCanAccessMemberAsync(dto.MemberProfileId, ct);
        return dto;
    }

    public async Task<WorkoutPlanDto> CreateAsync(UpsertWorkoutPlanRequest request, CancellationToken ct = default)
    {
        var trainerId = await PlanAccess.ResolveOwnerTrainerAsync(uow, profile, request.MemberProfileId, request.TrainerId, ct);
        await EnsureExercisesExistAsync(request, ct);

        var plan = new WorkoutPlan
        {
            MemberProfileId = request.MemberProfileId,
            TrainerId = trainerId,
            Title = request.Title.Trim(),
            Notes = request.Notes,
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            IsActive = request.IsActive,
            Days = BuildDays(request)
        };

        if (plan.IsActive) await DeactivateOthersAsync(request.MemberProfileId, null, ct);
        await uow.WorkoutPlans.AddAsync(plan, ct);
        await uow.SaveChangesAsync(ct);
        return await GetByIdAsync(plan.Id, ct);
    }

    public async Task<WorkoutPlanDto> UpdateAsync(int id, UpsertWorkoutPlanRequest request, CancellationToken ct = default)
    {
        var plan = await uow.WorkoutPlans.Query()
            .Include(p => p.Days).ThenInclude(d => d.Exercises)
            .FirstOrDefaultAsync(p => p.Id == id, ct) ?? throw new NotFoundException("Workout plan", id);

        if (plan.MemberProfileId != request.MemberProfileId)
            throw new BadRequestException("A plan cannot be moved to another member.");

        var trainerId = await PlanAccess.ResolveOwnerTrainerAsync(uow, profile, plan.MemberProfileId, request.TrainerId ?? plan.TrainerId, ct);
        await EnsureExercisesExistAsync(request, ct);

        plan.TrainerId = trainerId;
        plan.Title = request.Title.Trim();
        plan.Notes = request.Notes;
        plan.StartDate = request.StartDate;
        plan.EndDate = request.EndDate;
        plan.IsActive = request.IsActive;

        // Replace the whole day/exercise tree (simpler and safer than diffing nested collections).
        uow.WorkoutDays.RemoveRange(plan.Days);
        plan.Days = BuildDays(request);

        if (plan.IsActive) await DeactivateOthersAsync(plan.MemberProfileId, plan.Id, ct);
        await uow.SaveChangesAsync(ct);
        return await GetByIdAsync(id, ct);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var plan = await uow.WorkoutPlans.GetByIdAsync(id, ct) ?? throw new NotFoundException("Workout plan", id);
        await PlanAccess.ResolveOwnerTrainerAsync(uow, profile, plan.MemberProfileId, plan.TrainerId, ct);
        uow.WorkoutPlans.Remove(plan);
        await uow.SaveChangesAsync(ct);
    }

    private List<WorkoutDay> BuildDays(UpsertWorkoutPlanRequest request) =>
        request.Days.Select(d =>
        {
            var day = mapper.Map<WorkoutDay>(d);
            day.Title = d.Title.Trim();
            day.Exercises = d.IsRestDay
                ? []
                : d.Exercises.Select((e, i) =>
                {
                    var we = mapper.Map<WorkoutExercise>(e);
                    we.Order = e.Order > 0 ? e.Order : i + 1;
                    return we;
                }).ToList();
            return day;
        }).ToList();

    private async Task EnsureExercisesExistAsync(UpsertWorkoutPlanRequest request, CancellationToken ct)
    {
        var ids = request.Days.SelectMany(d => d.Exercises).Select(e => e.ExerciseId).Distinct().ToList();
        if (ids.Count == 0) return;
        var found = await uow.Exercises.CountAsync(e => ids.Contains(e.Id), ct);
        if (found != ids.Count) throw new ValidationException("days", "One or more selected exercises do not exist.");
    }

    private async Task DeactivateOthersAsync(int memberId, int? exceptId, CancellationToken ct)
    {
        var others = await uow.WorkoutPlans.Query()
            .Where(p => p.MemberProfileId == memberId && p.IsActive && p.Id != exceptId).ToListAsync(ct);
        foreach (var p in others) p.IsActive = false;
    }
}

// ================================================================== Nutrition plans

public interface INutritionPlanService
{
    Task<NutritionPlanDto?> GetMyActiveAsync(CancellationToken ct = default);
    Task<PagedResult<NutritionPlanSummaryDto>> GetAllAsync(PlanQuery query, CancellationToken ct = default);
    Task<NutritionPlanDto> GetByIdAsync(int id, CancellationToken ct = default);
    Task<NutritionPlanDto> CreateAsync(UpsertNutritionPlanRequest request, CancellationToken ct = default);
    Task<NutritionPlanDto> UpdateAsync(int id, UpsertNutritionPlanRequest request, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class NutritionPlanService(IUnitOfWork uow, IMapper mapper, ICurrentProfileService profile) : INutritionPlanService
{
    public async Task<NutritionPlanDto?> GetMyActiveAsync(CancellationToken ct = default)
    {
        var memberId = await profile.GetMemberProfileIdAsync(ct);
        return await uow.NutritionPlans.QueryNoTracking()
            .Where(p => p.MemberProfileId == memberId && p.IsActive)
            .OrderByDescending(p => p.StartDate).ThenByDescending(p => p.Id)
            .ProjectTo<NutritionPlanDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(ct);
    }

    public async Task<PagedResult<NutritionPlanSummaryDto>> GetAllAsync(PlanQuery q, CancellationToken ct = default)
    {
        var query = await PlanAccess.ScopeAsync(uow.NutritionPlans.QueryNoTracking(), profile, p => p.MemberProfile.AssignedTrainerId, ct);
        if (q.MemberProfileId.HasValue) query = query.Where(p => p.MemberProfileId == q.MemberProfileId);
        if (q.IsActive.HasValue) query = query.Where(p => p.IsActive == q.IsActive);
        if (!string.IsNullOrWhiteSpace(q.Search))
            query = query.Where(p => p.Title.Contains(q.Search) || p.MemberProfile.User.FirstName.Contains(q.Search) ||
                                     p.MemberProfile.User.LastName.Contains(q.Search));

        return await query.OrderByDescending(p => p.IsActive).ThenByDescending(p => p.StartDate)
            .ProjectTo<NutritionPlanSummaryDto>(mapper.ConfigurationProvider)
            .ToPagedResultAsync(q, ct);
    }

    public async Task<NutritionPlanDto> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var dto = await uow.NutritionPlans.QueryNoTracking().Where(p => p.Id == id)
            .ProjectTo<NutritionPlanDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Nutrition plan", id);
        await profile.EnsureCanAccessMemberAsync(dto.MemberProfileId, ct);
        return dto;
    }

    public async Task<NutritionPlanDto> CreateAsync(UpsertNutritionPlanRequest request, CancellationToken ct = default)
    {
        var trainerId = await PlanAccess.ResolveOwnerTrainerAsync(uow, profile, request.MemberProfileId, request.TrainerId, ct);
        var plan = new NutritionPlan
        {
            MemberProfileId = request.MemberProfileId,
            TrainerId = trainerId,
            Title = request.Title.Trim(),
            Notes = request.Notes,
            DailyCalories = request.DailyCalories,
            StartDate = request.StartDate,
            IsActive = request.IsActive,
            Meals = BuildMeals(request)
        };

        if (plan.IsActive) await DeactivateOthersAsync(request.MemberProfileId, null, ct);
        await uow.NutritionPlans.AddAsync(plan, ct);
        await uow.SaveChangesAsync(ct);
        return await GetByIdAsync(plan.Id, ct);
    }

    public async Task<NutritionPlanDto> UpdateAsync(int id, UpsertNutritionPlanRequest request, CancellationToken ct = default)
    {
        var plan = await uow.NutritionPlans.Query().Include(p => p.Meals)
            .FirstOrDefaultAsync(p => p.Id == id, ct) ?? throw new NotFoundException("Nutrition plan", id);

        if (plan.MemberProfileId != request.MemberProfileId)
            throw new BadRequestException("A plan cannot be moved to another member.");

        plan.TrainerId = await PlanAccess.ResolveOwnerTrainerAsync(uow, profile, plan.MemberProfileId, request.TrainerId ?? plan.TrainerId, ct);
        plan.Title = request.Title.Trim();
        plan.Notes = request.Notes;
        plan.DailyCalories = request.DailyCalories;
        plan.StartDate = request.StartDate;
        plan.IsActive = request.IsActive;

        uow.Meals.RemoveRange(plan.Meals);
        plan.Meals = BuildMeals(request);

        if (plan.IsActive) await DeactivateOthersAsync(plan.MemberProfileId, plan.Id, ct);
        await uow.SaveChangesAsync(ct);
        return await GetByIdAsync(id, ct);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var plan = await uow.NutritionPlans.GetByIdAsync(id, ct) ?? throw new NotFoundException("Nutrition plan", id);
        await PlanAccess.ResolveOwnerTrainerAsync(uow, profile, plan.MemberProfileId, plan.TrainerId, ct);
        uow.NutritionPlans.Remove(plan);
        await uow.SaveChangesAsync(ct);
    }

    private List<Meal> BuildMeals(UpsertNutritionPlanRequest request) =>
        request.Meals.Select((m, i) =>
        {
            var meal = mapper.Map<Meal>(m);
            meal.Order = m.Order > 0 ? m.Order : i + 1;
            return meal;
        }).ToList();

    private async Task DeactivateOthersAsync(int memberId, int? exceptId, CancellationToken ct)
    {
        var others = await uow.NutritionPlans.Query()
            .Where(p => p.MemberProfileId == memberId && p.IsActive && p.Id != exceptId).ToListAsync(ct);
        foreach (var p in others) p.IsActive = false;
    }
}
