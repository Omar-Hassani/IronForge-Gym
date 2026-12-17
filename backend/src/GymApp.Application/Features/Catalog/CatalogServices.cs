using System.Linq.Expressions;
using AutoMapper;
using AutoMapper.QueryableExtensions;
using GymApp.Application.Common.Exceptions;
using GymApp.Application.Common.Helpers;
using GymApp.Application.Common.Interfaces;
using GymApp.Application.Common.Models;
using GymApp.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace GymApp.Application.Features.Catalog;

// ================================================================== Membership plans

public interface IMembershipPlanService
{
    Task<List<MembershipPlanDto>> GetAllAsync(bool includeInactive, CancellationToken ct = default);
    Task<MembershipPlanDto> GetByIdAsync(int id, bool includeInactive, CancellationToken ct = default);
    Task<MembershipPlanDto> CreateAsync(UpsertMembershipPlanRequest request, CancellationToken ct = default);
    Task<MembershipPlanDto> UpdateAsync(int id, UpsertMembershipPlanRequest request, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class MembershipPlanService(IUnitOfWork uow, IMapper mapper) : IMembershipPlanService
{
    public Task<List<MembershipPlanDto>> GetAllAsync(bool includeInactive, CancellationToken ct = default) =>
        uow.Plans.QueryNoTracking()
            .Where(p => includeInactive || p.IsActive)
            .OrderBy(p => p.DisplayOrder).ThenBy(p => p.Price)
            .ProjectTo<MembershipPlanDto>(mapper.ConfigurationProvider)
            .ToListAsync(ct);

    public async Task<MembershipPlanDto> GetByIdAsync(int id, bool includeInactive, CancellationToken ct = default) =>
        await uow.Plans.QueryNoTracking()
            .Where(p => p.Id == id && (includeInactive || p.IsActive))
            .ProjectTo<MembershipPlanDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Membership plan", id);

    public async Task<MembershipPlanDto> CreateAsync(UpsertMembershipPlanRequest request, CancellationToken ct = default)
    {
        var plan = mapper.Map<MembershipPlan>(request);
        plan.Features = Clean(request.Features);
        await uow.Plans.AddAsync(plan, ct);
        await uow.SaveChangesAsync(ct);
        return mapper.Map<MembershipPlanDto>(plan);
    }

    public async Task<MembershipPlanDto> UpdateAsync(int id, UpsertMembershipPlanRequest request, CancellationToken ct = default)
    {
        var plan = await uow.Plans.GetByIdAsync(id, ct) ?? throw new NotFoundException("Membership plan", id);
        mapper.Map(request, plan);
        plan.Features = Clean(request.Features);
        await uow.SaveChangesAsync(ct);
        return mapper.Map<MembershipPlanDto>(plan);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var plan = await uow.Plans.GetByIdAsync(id, ct) ?? throw new NotFoundException("Membership plan", id);
        if (await uow.Subscriptions.AnyAsync(s => s.MembershipPlanId == id, ct))
            throw new ConflictException("This plan has subscriptions and cannot be deleted. Deactivate it instead.");
        uow.Plans.Remove(plan);
        await uow.SaveChangesAsync(ct);
    }

    private static List<string> Clean(IEnumerable<string> features) =>
        features.Select(f => f.Trim()).Where(f => f.Length > 0).Distinct().ToList();
}

// ================================================================== Training programs

public interface ITrainingProgramService
{
    Task<PagedResult<TrainingProgramDto>> GetAllAsync(TrainingProgramQuery query, bool isAdmin, CancellationToken ct = default);
    Task<TrainingProgramDto> GetByIdAsync(int id, bool isAdmin, CancellationToken ct = default);
    Task<TrainingProgramDto> CreateAsync(UpsertTrainingProgramRequest request, CancellationToken ct = default);
    Task<TrainingProgramDto> UpdateAsync(int id, UpsertTrainingProgramRequest request, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class TrainingProgramService(IUnitOfWork uow, IMapper mapper, IFileStorageService files) : ITrainingProgramService
{
    private static readonly Dictionary<string, Expression<Func<TrainingProgram, object>>> SortMap = new()
    {
        ["name"] = p => p.Name,
        ["level"] = p => p.Level,
        ["goal"] = p => p.Goal,
        ["duration"] = p => p.DurationWeeks,
        ["createdat"] = p => p.CreatedAt,
    };

    public Task<PagedResult<TrainingProgramDto>> GetAllAsync(TrainingProgramQuery q, bool isAdmin, CancellationToken ct = default)
    {
        var query = uow.Programs.QueryNoTracking();
        if (!(isAdmin && q.IncludeInactive)) query = query.Where(p => p.IsActive);
        if (q.Goal.HasValue) query = query.Where(p => p.Goal == q.Goal);
        if (q.Level.HasValue) query = query.Where(p => p.Level == q.Level);
        if (!string.IsNullOrWhiteSpace(q.Search))
            query = query.Where(p => p.Name.Contains(q.Search) || p.Description.Contains(q.Search));

        return query.ApplySort(q, SortMap, p => p.Level)
            .ProjectTo<TrainingProgramDto>(mapper.ConfigurationProvider)
            .ToPagedResultAsync(q, ct);
    }

    public async Task<TrainingProgramDto> GetByIdAsync(int id, bool isAdmin, CancellationToken ct = default) =>
        await uow.Programs.QueryNoTracking()
            .Where(p => p.Id == id && (isAdmin || p.IsActive))
            .ProjectTo<TrainingProgramDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Training program", id);

    public async Task<TrainingProgramDto> CreateAsync(UpsertTrainingProgramRequest request, CancellationToken ct = default)
    {
        var entity = mapper.Map<TrainingProgram>(request);
        await uow.Programs.AddAsync(entity, ct);
        await uow.SaveChangesAsync(ct);
        return mapper.Map<TrainingProgramDto>(entity);
    }

    public async Task<TrainingProgramDto> UpdateAsync(int id, UpsertTrainingProgramRequest request, CancellationToken ct = default)
    {
        var entity = await uow.Programs.GetByIdAsync(id, ct) ?? throw new NotFoundException("Training program", id);
        files.DeleteIfReplaced(entity.ImageUrl, request.ImageUrl);
        mapper.Map(request, entity);
        await uow.SaveChangesAsync(ct);
        return mapper.Map<TrainingProgramDto>(entity);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var entity = await uow.Programs.GetByIdAsync(id, ct) ?? throw new NotFoundException("Training program", id);
        uow.Programs.Remove(entity);
        await uow.SaveChangesAsync(ct);
        files.Delete(entity.ImageUrl);
    }
}

// ================================================================== Exercises

public interface IExerciseService
{
    Task<PagedResult<ExerciseDto>> GetAllAsync(ExerciseQuery query, CancellationToken ct = default);
    Task<ExerciseDto> GetByIdAsync(int id, CancellationToken ct = default);
    Task<ExerciseDto> CreateAsync(UpsertExerciseRequest request, CancellationToken ct = default);
    Task<ExerciseDto> UpdateAsync(int id, UpsertExerciseRequest request, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class ExerciseService(IUnitOfWork uow, IMapper mapper, IFileStorageService files) : IExerciseService
{
    private static readonly Dictionary<string, Expression<Func<Exercise, object>>> SortMap = new()
    {
        ["name"] = e => e.Name,
        ["musclegroup"] = e => e.MuscleGroup,
        ["createdat"] = e => e.CreatedAt,
    };

    public Task<PagedResult<ExerciseDto>> GetAllAsync(ExerciseQuery q, CancellationToken ct = default)
    {
        var query = uow.Exercises.QueryNoTracking();
        if (q.MuscleGroup.HasValue) query = query.Where(e => e.MuscleGroup == q.MuscleGroup);
        if (!string.IsNullOrWhiteSpace(q.Search))
            query = query.Where(e => e.Name.Contains(q.Search) || (e.Equipment != null && e.Equipment.Contains(q.Search)));

        return query.ApplySort(q, SortMap, e => e.Name)
            .ProjectTo<ExerciseDto>(mapper.ConfigurationProvider)
            .ToPagedResultAsync(q, ct);
    }

    public async Task<ExerciseDto> GetByIdAsync(int id, CancellationToken ct = default) =>
        await uow.Exercises.QueryNoTracking().Where(e => e.Id == id)
            .ProjectTo<ExerciseDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Exercise", id);

    public async Task<ExerciseDto> CreateAsync(UpsertExerciseRequest request, CancellationToken ct = default)
    {
        if (await uow.Exercises.AnyAsync(e => e.Name == request.Name.Trim(), ct))
            throw new ConflictException("An exercise with this name already exists.");

        var entity = mapper.Map<Exercise>(request);
        entity.Name = entity.Name.Trim();
        await uow.Exercises.AddAsync(entity, ct);
        await uow.SaveChangesAsync(ct);
        return mapper.Map<ExerciseDto>(entity);
    }

    public async Task<ExerciseDto> UpdateAsync(int id, UpsertExerciseRequest request, CancellationToken ct = default)
    {
        var entity = await uow.Exercises.GetByIdAsync(id, ct) ?? throw new NotFoundException("Exercise", id);
        if (await uow.Exercises.AnyAsync(e => e.Id != id && e.Name == request.Name.Trim(), ct))
            throw new ConflictException("An exercise with this name already exists.");

        files.DeleteIfReplaced(entity.ImageUrl, request.ImageUrl);
        mapper.Map(request, entity);
        entity.Name = entity.Name.Trim();
        await uow.SaveChangesAsync(ct);
        return mapper.Map<ExerciseDto>(entity);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var entity = await uow.Exercises.GetByIdAsync(id, ct) ?? throw new NotFoundException("Exercise", id);
        if (await uow.WorkoutExercises.AnyAsync(w => w.ExerciseId == id, ct))
            throw new ConflictException("This exercise is used in workout plans and cannot be deleted.");
        uow.Exercises.Remove(entity);
        await uow.SaveChangesAsync(ct);
        files.Delete(entity.ImageUrl);
    }
}
