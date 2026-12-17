using AutoMapper;
using AutoMapper.QueryableExtensions;
using GymApp.Application.Common;
using GymApp.Application.Common.Interfaces;
using GymApp.Application.Common.Models;
using GymApp.Application.Common.Services;
using GymApp.Application.Features.Billing;
using GymApp.Application.Features.Classes;
using GymApp.Application.Features.Members;
using GymApp.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace GymApp.Application.Features.Dashboard;

// ================================================================== Contracts

public record MonthlyValueDto(int Year, int Month, decimal Value);

public record LabelValueDto(string Label, decimal Value);

public class AdminDashboardDto
{
    public int ActiveMembers { get; set; }
    public int TotalMembers { get; set; }
    public int TotalTrainers { get; set; }
    public int NewMembersThisMonth { get; set; }
    public int NewMembersLastMonth { get; set; }
    public decimal RevenueThisMonth { get; set; }
    public decimal RevenueLastMonth { get; set; }
    public decimal? RevenueChangePercent => RevenueLastMonth == 0 ? null : Math.Round((RevenueThisMonth - RevenueLastMonth) / RevenueLastMonth * 100, 1);
    public int PendingSubscriptions { get; set; }
    public int PendingPayments { get; set; }
    public decimal PendingPaymentsAmount { get; set; }
    public int ExpiringSoonCount { get; set; }
    public int ExpiringSoonDays { get; set; }
    public int UnreadMessages { get; set; }
    public int BookingsThisWeek { get; set; }

    public List<MonthlyValueDto> RevenueByMonth { get; set; } = [];
    public List<MonthlyValueDto> NewMembersByMonth { get; set; } = [];
    public List<LabelValueDto> ActiveMembersByPlan { get; set; } = [];
    public List<LabelValueDto> SubscriptionsByStatus { get; set; } = [];
    public List<SubscriptionDto> ExpiringSoon { get; set; } = [];
}

public class TrainerMemberDto
{
    public int MemberProfileId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string? ProfileImageUrl { get; set; }
    public FitnessGoal? Goal { get; set; }
    public bool HasActiveMembership { get; set; }
    public decimal? StartWeight { get; set; }
    public decimal? CurrentWeight { get; set; }
    public decimal? WeightChange => StartWeight.HasValue && CurrentWeight.HasValue ? CurrentWeight - StartWeight : null;
    public decimal? CurrentBodyFat { get; set; }
    public DateOnly? LastProgressDate { get; set; }
    public int ProgressEntriesCount { get; set; }
    public bool HasActiveWorkoutPlan { get; set; }
    public bool HasActiveNutritionPlan { get; set; }
}

public class TrainerDashboardDto
{
    public int AssignedMembers { get; set; }
    public int ActiveMembers { get; set; }
    public int ClassesPerWeek { get; set; }
    public int BookingsThisWeek { get; set; }
    public int MembersWithoutWorkoutPlan { get; set; }
    public int MembersWithoutNutritionPlan { get; set; }
    public List<ScheduleItemDto> UpcomingClasses { get; set; } = [];
    public List<TrainerMemberDto> RecentlyActiveMembers { get; set; } = [];
}

// ================================================================== Admin dashboard

public interface IAdminDashboardService
{
    Task<AdminDashboardDto> GetAsync(CancellationToken ct = default);
}

public class AdminDashboardService(IUnitOfWork uow, IMapper mapper, IDateTimeProvider clock, IOptions<GymSettings> gymOptions)
    : IAdminDashboardService
{
    public async Task<AdminDashboardDto> GetAsync(CancellationToken ct = default)
    {
        var today = clock.Today;
        var alertDays = gymOptions.Value.RenewalAlertDays;
        var expiringLimit = today.AddDays(alertDays);

        var monthStart = new DateOnly(today.Year, today.Month, 1);
        var lastMonthStart = monthStart.AddMonths(-1);
        var seriesStart = monthStart.AddMonths(-11);
        var monthStartDt = monthStart.ToDateTime(TimeOnly.MinValue);
        var lastMonthStartDt = lastMonthStart.ToDateTime(TimeOnly.MinValue);
        var seriesStartDt = seriesStart.ToDateTime(TimeOnly.MinValue);

        var subs = uow.Subscriptions.QueryNoTracking();
        var payments = uow.Payments.QueryNoTracking();
        var members = uow.Members.QueryNoTracking();

        var dto = new AdminDashboardDto
        {
            ExpiringSoonDays = alertDays,
            TotalMembers = await members.CountAsync(ct),
            TotalTrainers = await uow.Trainers.CountAsync(t => t.IsActive, ct),
            ActiveMembers = await members.CountAsync(m => m.Subscriptions.Any(s =>
                s.Status == SubscriptionStatus.Active && s.StartDate <= today && s.EndDate >= today), ct),
            NewMembersThisMonth = await members.CountAsync(m => m.User.CreatedAt >= monthStartDt, ct),
            NewMembersLastMonth = await members.CountAsync(m => m.User.CreatedAt >= lastMonthStartDt && m.User.CreatedAt < monthStartDt, ct),
            RevenueThisMonth = await payments.Where(p => p.Status == PaymentStatus.Completed && p.PaymentDate >= monthStartDt)
                .SumAsync(p => (decimal?)p.Amount, ct) ?? 0,
            RevenueLastMonth = await payments.Where(p => p.Status == PaymentStatus.Completed && p.PaymentDate >= lastMonthStartDt && p.PaymentDate < monthStartDt)
                .SumAsync(p => (decimal?)p.Amount, ct) ?? 0,
            PendingSubscriptions = await subs.CountAsync(s => s.Status == SubscriptionStatus.Pending, ct),
            PendingPayments = await payments.CountAsync(p => p.Status == PaymentStatus.Pending, ct),
            PendingPaymentsAmount = await payments.Where(p => p.Status == PaymentStatus.Pending).SumAsync(p => (decimal?)p.Amount, ct) ?? 0,
            ExpiringSoonCount = await subs.CountAsync(s => s.Status == SubscriptionStatus.Active && s.EndDate >= today && s.EndDate <= expiringLimit, ct),
            UnreadMessages = await uow.ContactMessages.CountAsync(m => !m.IsRead, ct),
            BookingsThisWeek = await uow.ClassBookings.CountAsync(b =>
                b.ClassDate >= today && b.ClassDate <= today.AddDays(6) && b.Status == BookingStatus.Booked, ct)
        };

        // ---- Revenue per month (last 12 months, zero-filled)
        var revenue = await payments
            .Where(p => p.Status == PaymentStatus.Completed && p.PaymentDate >= seriesStartDt)
            .GroupBy(p => new { p.PaymentDate.Year, p.PaymentDate.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Total = g.Sum(p => p.Amount) })
            .ToListAsync(ct);

        var joined = await members
            .Where(m => m.User.CreatedAt >= seriesStartDt)
            .GroupBy(m => new { m.User.CreatedAt.Year, m.User.CreatedAt.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Count = g.Count() })
            .ToListAsync(ct);

        for (var i = 0; i < 12; i++)
        {
            var m = seriesStart.AddMonths(i);
            dto.RevenueByMonth.Add(new MonthlyValueDto(m.Year, m.Month,
                revenue.FirstOrDefault(r => r.Year == m.Year && r.Month == m.Month)?.Total ?? 0));
            dto.NewMembersByMonth.Add(new MonthlyValueDto(m.Year, m.Month,
                joined.FirstOrDefault(r => r.Year == m.Year && r.Month == m.Month)?.Count ?? 0));
        }

        // ---- Breakdowns
        dto.ActiveMembersByPlan = (await subs
                .Where(s => s.Status == SubscriptionStatus.Active && s.StartDate <= today && s.EndDate >= today)
                .GroupBy(s => s.MembershipPlan.Name)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToListAsync(ct))
            .OrderByDescending(x => x.Count)
            .Select(x => new LabelValueDto(x.Key, x.Count)).ToList();

        dto.SubscriptionsByStatus = (await subs.GroupBy(s => s.Status)
                .Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct))
            .Select(x => new LabelValueDto(x.Key.ToString(), x.Count)).ToList();

        dto.ExpiringSoon = await subs
            .Where(s => s.Status == SubscriptionStatus.Active && s.EndDate >= today && s.EndDate <= expiringLimit)
            .OrderBy(s => s.EndDate).Take(10)
            .ProjectTo<SubscriptionDto>(mapper.ConfigurationProvider)
            .ToListAsync(ct);
        foreach (var s in dto.ExpiringSoon) s.DaysRemaining = s.EndDate.DayNumber - today.DayNumber + 1;

        return dto;
    }
}

// ================================================================== Trainer portal

public interface ITrainerPortalService
{
    Task<TrainerDashboardDto> GetDashboardAsync(CancellationToken ct = default);
    Task<PagedResult<TrainerMemberDto>> GetMyMembersAsync(QueryParameters query, CancellationToken ct = default);
}

public class TrainerPortalService(
    IUnitOfWork uow, IDateTimeProvider clock, ICurrentProfileService profile, IGymClassService classService)
    : ITrainerPortalService
{
    public async Task<TrainerDashboardDto> GetDashboardAsync(CancellationToken ct = default)
    {
        var trainerId = await profile.GetTrainerIdAsync(ct);
        var today = clock.Today;
        var mine = uow.Members.QueryNoTracking().Where(m => m.AssignedTrainerId == trainerId);

        var schedule = await classService.GetMyTrainerScheduleAsync(today, ct);

        var recent = await MembersQuery(trainerId, today)
            .Where(m => m.LastProgressDate != null)
            .OrderByDescending(m => m.LastProgressDate)
            .Take(5)
            .ToListAsync(ct);

        return new TrainerDashboardDto
        {
            AssignedMembers = await mine.CountAsync(ct),
            ActiveMembers = await mine.CountAsync(m => m.Subscriptions.Any(s =>
                s.Status == SubscriptionStatus.Active && s.StartDate <= today && s.EndDate >= today), ct),
            ClassesPerWeek = await uow.Classes.CountAsync(c => c.TrainerId == trainerId && c.IsActive, ct),
            BookingsThisWeek = schedule.Sum(s => s.BookedCount),
            MembersWithoutWorkoutPlan = await mine.CountAsync(m => !m.WorkoutPlans.Any(p => p.IsActive), ct),
            MembersWithoutNutritionPlan = await mine.CountAsync(m => !m.NutritionPlans.Any(p => p.IsActive), ct),
            UpcomingClasses = schedule.Where(s => !s.HasStarted).Take(6).ToList(),
            RecentlyActiveMembers = recent
        };
    }

    public async Task<PagedResult<TrainerMemberDto>> GetMyMembersAsync(QueryParameters q, CancellationToken ct = default)
    {
        var trainerId = await profile.GetTrainerIdAsync(ct);
        var query = MembersQuery(trainerId, clock.Today);
        if (!string.IsNullOrWhiteSpace(q.Search))
            query = query.Where(m => m.FullName.Contains(q.Search) || m.Email.Contains(q.Search));

        query = (q.SortBy?.ToLowerInvariant()) switch
        {
            "lastprogress" => q.IsDescending ? query.OrderByDescending(m => m.LastProgressDate) : query.OrderBy(m => m.LastProgressDate),
            _ => q.IsDescending ? query.OrderByDescending(m => m.FullName) : query.OrderBy(m => m.FullName)
        };
        return await query.ToPagedResultAsync(q, ct);
    }

    private IQueryable<TrainerMemberDto> MembersQuery(int trainerId, DateOnly today) =>
        uow.Members.QueryNoTracking()
            .Where(m => m.AssignedTrainerId == trainerId)
            .Select(m => new TrainerMemberDto
            {
                MemberProfileId = m.Id,
                FullName = m.User.FirstName + " " + m.User.LastName,
                Email = m.User.Email!,
                PhoneNumber = m.User.PhoneNumber,
                ProfileImageUrl = m.User.ProfileImageUrl,
                Goal = m.Goal,
                HasActiveMembership = m.Subscriptions.Any(s =>
                    s.Status == SubscriptionStatus.Active && s.StartDate <= today && s.EndDate >= today),
                StartWeight = m.ProgressEntries.OrderBy(p => p.Date).Select(p => (decimal?)p.WeightKg).FirstOrDefault(),
                CurrentWeight = m.ProgressEntries.OrderByDescending(p => p.Date).Select(p => (decimal?)p.WeightKg).FirstOrDefault(),
                CurrentBodyFat = m.ProgressEntries.Where(p => p.BodyFatPercentage != null)
                    .OrderByDescending(p => p.Date).Select(p => p.BodyFatPercentage).FirstOrDefault(),
                LastProgressDate = m.ProgressEntries.OrderByDescending(p => p.Date).Select(p => (DateOnly?)p.Date).FirstOrDefault(),
                ProgressEntriesCount = m.ProgressEntries.Count,
                HasActiveWorkoutPlan = m.WorkoutPlans.Any(p => p.IsActive),
                HasActiveNutritionPlan = m.NutritionPlans.Any(p => p.IsActive)
            });
}
