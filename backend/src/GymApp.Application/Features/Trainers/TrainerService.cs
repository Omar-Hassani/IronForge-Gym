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
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace GymApp.Application.Features.Trainers;

public interface ITrainerService
{
    Task<PagedResult<TrainerDto>> GetPublicAsync(TrainerQuery query, CancellationToken ct = default);
    Task<TrainerDetailDto> GetPublicByIdAsync(int id, CancellationToken ct = default);
    Task<PagedResult<TrainerAdminDto>> GetAdminListAsync(TrainerQuery query, CancellationToken ct = default);
    Task<TrainerAdminDto> GetAdminByIdAsync(int id, CancellationToken ct = default);
    Task<List<LookupDto>> GetLookupAsync(CancellationToken ct = default);
    Task<TrainerAdminDto> CreateAsync(CreateTrainerRequest request, CancellationToken ct = default);
    Task<TrainerAdminDto> UpdateAsync(int id, UpdateTrainerRequest request, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
    Task<TrainerAdminDto> GetMyProfileAsync(CancellationToken ct = default);
    Task<TrainerAdminDto> UpdateMyProfileAsync(UpdateMyTrainerProfileRequest request, CancellationToken ct = default);
}

public class TrainerService(
    IUnitOfWork uow,
    IMapper mapper,
    UserManager<ApplicationUser> userManager,
    IFileStorageService files,
    ICurrentProfileService profile) : ITrainerService
{
    private static readonly Dictionary<string, Expression<Func<Trainer, object>>> SortMap = new()
    {
        ["name"] = t => t.User.FirstName,
        ["experience"] = t => t.YearsOfExperience,
        ["specialty"] = t => t.Specialty,
        ["createdat"] = t => t.CreatedAt,
    };

    private IQueryable<Trainer> Filter(TrainerQuery q, bool publicOnly)
    {
        var query = uow.Trainers.QueryNoTracking();
        if (publicOnly) query = query.Where(t => t.IsActive && t.User.IsActive);
        else if (q.IsActive.HasValue) query = query.Where(t => t.IsActive == q.IsActive.Value);

        if (!string.IsNullOrWhiteSpace(q.Specialty))
            query = query.Where(t => t.Specialty.Contains(q.Specialty));

        if (!string.IsNullOrWhiteSpace(q.Search))
        {
            var s = q.Search.Trim();
            query = query.Where(t => t.User.FirstName.Contains(s) || t.User.LastName.Contains(s) ||
                                     t.Specialty.Contains(s) || (!publicOnly && t.User.Email!.Contains(s)));
        }

        return query.ApplySort(q, SortMap, t => t.YearsOfExperience, defaultDescending: true);
    }

    public Task<PagedResult<TrainerDto>> GetPublicAsync(TrainerQuery query, CancellationToken ct = default) =>
        Filter(query, publicOnly: true).ProjectTo<TrainerDto>(mapper.ConfigurationProvider).ToPagedResultAsync(query, ct);

    public async Task<TrainerDetailDto> GetPublicByIdAsync(int id, CancellationToken ct = default) =>
        await uow.Trainers.QueryNoTracking()
            .Where(t => t.Id == id && t.IsActive && t.User.IsActive)
            .ProjectTo<TrainerDetailDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Trainer", id);

    public Task<PagedResult<TrainerAdminDto>> GetAdminListAsync(TrainerQuery query, CancellationToken ct = default) =>
        Filter(query, publicOnly: false).ProjectTo<TrainerAdminDto>(mapper.ConfigurationProvider).ToPagedResultAsync(query, ct);

    public async Task<TrainerAdminDto> GetAdminByIdAsync(int id, CancellationToken ct = default) =>
        await uow.Trainers.QueryNoTracking().Where(t => t.Id == id)
            .ProjectTo<TrainerAdminDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Trainer", id);

    public Task<List<LookupDto>> GetLookupAsync(CancellationToken ct = default) =>
        uow.Trainers.QueryNoTracking()
            .Where(t => t.IsActive)
            .OrderBy(t => t.User.FirstName)
            .Select(t => new LookupDto(t.Id, t.User.FirstName + " " + t.User.LastName))
            .ToListAsync(ct);

    public async Task<TrainerAdminDto> CreateAsync(CreateTrainerRequest request, CancellationToken ct = default)
    {
        if (await userManager.FindByEmailAsync(request.Email) != null)
            throw new ConflictException("An account with this email already exists.");

        var trainer = mapper.Map<Trainer>(request);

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
            var roleResult = await userManager.AddToRoleAsync(user, Roles.Trainer);
            if (!roleResult.Succeeded) throw IdentityErrors.ToValidation(roleResult);

            trainer.UserId = user.Id;
            await uow.Trainers.AddAsync(trainer, token);
            await uow.SaveChangesAsync(token);
        }, ct);

        return await GetAdminByIdAsync(trainer.Id, ct);
    }

    public async Task<TrainerAdminDto> UpdateAsync(int id, UpdateTrainerRequest request, CancellationToken ct = default)
    {
        var trainer = await uow.Trainers.Query().Include(t => t.User).FirstOrDefaultAsync(t => t.Id == id, ct)
                      ?? throw new NotFoundException("Trainer", id);

        files.DeleteIfReplaced(trainer.PhotoUrl, request.PhotoUrl);
        mapper.Map(request, trainer);
        trainer.User.FirstName = request.FirstName.Trim();
        trainer.User.LastName = request.LastName.Trim();
        trainer.User.PhoneNumber = request.PhoneNumber;

        await uow.SaveChangesAsync(ct);
        return await GetAdminByIdAsync(id, ct);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var trainer = await uow.Trainers.Query().Include(t => t.User).FirstOrDefaultAsync(t => t.Id == id, ct)
                      ?? throw new NotFoundException("Trainer", id);

        var hasHistory = await uow.Classes.AnyAsync(c => c.TrainerId == id, ct) ||
                         await uow.WorkoutPlans.AnyAsync(p => p.TrainerId == id, ct) ||
                         await uow.NutritionPlans.AnyAsync(p => p.TrainerId == id, ct);
        if (hasHistory)
            throw new ConflictException("This trainer has classes or plans. Deactivate the trainer instead of deleting, or reassign them first.");

        await uow.ExecuteInTransactionAsync(async token =>
        {
            // Unassign members (FK uses ClientSetNull).
            var members = await uow.Members.Query().Where(m => m.AssignedTrainerId == id).ToListAsync(token);
            foreach (var m in members) m.AssignedTrainerId = null;
            await uow.SaveChangesAsync(token);

            var result = await userManager.DeleteAsync(trainer.User); // cascades to the Trainer row
            if (!result.Succeeded) throw IdentityErrors.ToValidation(result);
        }, ct);

        files.Delete(trainer.PhotoUrl);
    }

    public async Task<TrainerAdminDto> GetMyProfileAsync(CancellationToken ct = default) =>
        await GetAdminByIdAsync(await profile.GetTrainerIdAsync(ct), ct);

    public async Task<TrainerAdminDto> UpdateMyProfileAsync(UpdateMyTrainerProfileRequest request, CancellationToken ct = default)
    {
        var id = await profile.GetTrainerIdAsync(ct);
        var trainer = await uow.Trainers.Query().Include(t => t.User).FirstAsync(t => t.Id == id, ct);

        files.DeleteIfReplaced(trainer.PhotoUrl, request.PhotoUrl);
        mapper.Map(request, trainer);
        trainer.User.PhoneNumber = request.PhoneNumber;
        await uow.SaveChangesAsync(ct);
        return await GetAdminByIdAsync(id, ct);
    }
}

