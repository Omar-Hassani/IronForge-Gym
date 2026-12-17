using AutoMapper;
using AutoMapper.QueryableExtensions;
using FluentValidation;
using GymApp.Application.Common.Exceptions;
using GymApp.Application.Common.Helpers;
using GymApp.Application.Common.Interfaces;
using GymApp.Application.Common.Services;
using GymApp.Application.Features.Trainers;
using GymApp.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace GymApp.Application.Features.Progress;

// ------------------------------------------------------------------ Contracts

public class ProgressEntryDto
{
    public int Id { get; set; }
    public int MemberProfileId { get; set; }
    public DateOnly Date { get; set; }
    public decimal WeightKg { get; set; }
    public decimal? BodyFatPercentage { get; set; }
    public decimal? ChestCm { get; set; }
    public decimal? ArmsCm { get; set; }
    public decimal? WaistCm { get; set; }
    public decimal? ThighsCm { get; set; }
    public string? PhotoUrl { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Entries (oldest first, ready for charts) plus headline numbers.</summary>
public class ProgressOverviewDto
{
    public int MemberProfileId { get; set; }
    public List<ProgressEntryDto> Entries { get; set; } = [];
    public decimal? StartWeight { get; set; }
    public decimal? CurrentWeight { get; set; }
    public decimal? WeightChange => StartWeight.HasValue && CurrentWeight.HasValue ? CurrentWeight - StartWeight : null;
    public decimal? StartBodyFat { get; set; }
    public decimal? CurrentBodyFat { get; set; }
    public decimal? BodyFatChange => StartBodyFat.HasValue && CurrentBodyFat.HasValue ? CurrentBodyFat - StartBodyFat : null;
}

public class UpsertProgressEntryRequest
{
    public DateOnly Date { get; set; }
    public decimal WeightKg { get; set; }
    public decimal? BodyFatPercentage { get; set; }
    public decimal? ChestCm { get; set; }
    public decimal? ArmsCm { get; set; }
    public decimal? WaistCm { get; set; }
    public decimal? ThighsCm { get; set; }
    public string? PhotoUrl { get; set; }
    public string? Notes { get; set; }
}

public class UpsertProgressEntryRequestValidator : AbstractValidator<UpsertProgressEntryRequest>
{
    public UpsertProgressEntryRequestValidator()
    {
        RuleFor(x => x.Date).NotEmpty()
            .LessThanOrEqualTo(_ => DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1))).WithMessage("Date cannot be in the future.")
            .GreaterThan(_ => DateOnly.FromDateTime(DateTime.UtcNow.AddYears(-10))).WithMessage("Date is too far in the past.");
        RuleFor(x => x.WeightKg).InclusiveBetween(20, 400);
        RuleFor(x => x.BodyFatPercentage).InclusiveBetween(2, 70).When(x => x.BodyFatPercentage.HasValue);
        RuleFor(x => x.ChestCm).InclusiveBetween(40, 250).When(x => x.ChestCm.HasValue);
        RuleFor(x => x.ArmsCm).InclusiveBetween(10, 100).When(x => x.ArmsCm.HasValue);
        RuleFor(x => x.WaistCm).InclusiveBetween(40, 250).When(x => x.WaistCm.HasValue);
        RuleFor(x => x.ThighsCm).InclusiveBetween(20, 150).When(x => x.ThighsCm.HasValue);
        RuleFor(x => x.PhotoUrl).MaximumLength(500).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid image URL.");
        RuleFor(x => x.Notes).MaximumLength(1000);
    }
}

public class ProgressMappingProfile : Profile
{
    public ProgressMappingProfile()
    {
        CreateMap<ProgressEntry, ProgressEntryDto>();
        CreateMap<UpsertProgressEntryRequest, ProgressEntry>();
    }
}

// ------------------------------------------------------------------ Service

public interface IProgressService
{
    Task<ProgressOverviewDto> GetMyOverviewAsync(CancellationToken ct = default);
    Task<ProgressOverviewDto> GetMemberOverviewAsync(int memberProfileId, CancellationToken ct = default);
    Task<ProgressEntryDto> CreateAsync(UpsertProgressEntryRequest request, CancellationToken ct = default);
    Task<ProgressEntryDto> UpdateAsync(int id, UpsertProgressEntryRequest request, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class ProgressService(IUnitOfWork uow, IMapper mapper, ICurrentProfileService profile, IFileStorageService files)
    : IProgressService
{
    public async Task<ProgressOverviewDto> GetMyOverviewAsync(CancellationToken ct = default) =>
        await BuildOverviewAsync(await profile.GetMemberProfileIdAsync(ct), ct);

    public async Task<ProgressOverviewDto> GetMemberOverviewAsync(int memberProfileId, CancellationToken ct = default)
    {
        await profile.EnsureCanAccessMemberAsync(memberProfileId, ct);
        return await BuildOverviewAsync(memberProfileId, ct);
    }

    public async Task<ProgressEntryDto> CreateAsync(UpsertProgressEntryRequest request, CancellationToken ct = default)
    {
        var memberId = await profile.GetMemberProfileIdAsync(ct);
        var entry = mapper.Map<ProgressEntry>(request);
        entry.MemberProfileId = memberId;
        await uow.ProgressEntries.AddAsync(entry, ct);
        await uow.SaveChangesAsync(ct);
        await SyncProfileWeightAsync(memberId, ct);
        return mapper.Map<ProgressEntryDto>(entry);
    }

    public async Task<ProgressEntryDto> UpdateAsync(int id, UpsertProgressEntryRequest request, CancellationToken ct = default)
    {
        var entry = await LoadOwnAsync(id, ct);
        files.DeleteIfReplaced(entry.PhotoUrl, request.PhotoUrl);
        mapper.Map(request, entry);
        await uow.SaveChangesAsync(ct);
        await SyncProfileWeightAsync(entry.MemberProfileId, ct);
        return mapper.Map<ProgressEntryDto>(entry);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var entry = await LoadOwnAsync(id, ct);
        uow.ProgressEntries.Remove(entry);
        await uow.SaveChangesAsync(ct);
        files.Delete(entry.PhotoUrl);
        await SyncProfileWeightAsync(entry.MemberProfileId, ct);
    }

    private async Task<ProgressEntry> LoadOwnAsync(int id, CancellationToken ct)
    {
        var entry = await uow.ProgressEntries.GetByIdAsync(id, ct) ?? throw new NotFoundException("Progress entry", id);
        if (entry.MemberProfileId != await profile.GetMemberProfileIdAsync(ct)) throw new ForbiddenException();
        return entry;
    }

    private async Task<ProgressOverviewDto> BuildOverviewAsync(int memberId, CancellationToken ct)
    {
        var entries = await uow.ProgressEntries.QueryNoTracking()
            .Where(p => p.MemberProfileId == memberId)
            .OrderBy(p => p.Date).ThenBy(p => p.Id)
            .ProjectTo<ProgressEntryDto>(mapper.ConfigurationProvider)
            .ToListAsync(ct);

        var withFat = entries.Where(e => e.BodyFatPercentage.HasValue).ToList();
        return new ProgressOverviewDto
        {
            MemberProfileId = memberId,
            Entries = entries,
            StartWeight = entries.FirstOrDefault()?.WeightKg,
            CurrentWeight = entries.LastOrDefault()?.WeightKg,
            StartBodyFat = withFat.FirstOrDefault()?.BodyFatPercentage,
            CurrentBodyFat = withFat.LastOrDefault()?.BodyFatPercentage
        };
    }

    /// <summary>Keeps MemberProfile.WeightKg equal to the most recent progress entry.</summary>
    private async Task SyncProfileWeightAsync(int memberId, CancellationToken ct)
    {
        var latest = await uow.ProgressEntries.QueryNoTracking()
            .Where(p => p.MemberProfileId == memberId)
            .OrderByDescending(p => p.Date).ThenByDescending(p => p.Id)
            .Select(p => (decimal?)p.WeightKg).FirstOrDefaultAsync(ct);
        if (latest == null) return;

        var member = await uow.Members.GetByIdAsync(memberId, ct);
        if (member != null && member.WeightKg != latest)
        {
            member.WeightKg = latest;
            await uow.SaveChangesAsync(ct);
        }
    }
}
