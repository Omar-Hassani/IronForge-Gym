using System.Linq.Expressions;
using AutoMapper;
using AutoMapper.QueryableExtensions;
using GymApp.Application.Common;
using GymApp.Application.Common.Exceptions;
using GymApp.Application.Common.Interfaces;
using GymApp.Application.Common.Models;
using GymApp.Application.Common.Services;
using GymApp.Domain.Entities;
using GymApp.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace GymApp.Application.Features.Billing;

// ================================================================== Subscriptions

public interface ISubscriptionService
{
    Task<MySubscriptionStatusDto> GetMyStatusAsync(CancellationToken ct = default);
    Task<List<SubscriptionDto>> GetMyHistoryAsync(CancellationToken ct = default);
    Task<SubscriptionDto> RequestAsync(RequestSubscriptionRequest request, CancellationToken ct = default);

    Task<PagedResult<SubscriptionDto>> GetAllAsync(SubscriptionQuery query, CancellationToken ct = default);
    Task<SubscriptionDto> GetByIdAsync(int id, CancellationToken ct = default);
    Task<SubscriptionDto> CreateAsync(CreateSubscriptionRequest request, CancellationToken ct = default);
    Task<SubscriptionDto> ActivateAsync(int id, ActivateSubscriptionRequest request, CancellationToken ct = default);
    Task<SubscriptionDto> RenewAsync(int id, RenewSubscriptionRequest request, CancellationToken ct = default);
    Task<SubscriptionDto> CancelAsync(int id, CancelSubscriptionRequest request, CancellationToken ct = default);
}

public class SubscriptionService(
    IUnitOfWork uow,
    IMapper mapper,
    IDateTimeProvider clock,
    ICurrentProfileService profile,
    IOptions<GymSettings> gymOptions) : ISubscriptionService
{
    private static readonly Dictionary<string, Expression<Func<Subscription, object>>> SortMap = new()
    {
        ["startdate"] = s => s.StartDate,
        ["enddate"] = s => s.EndDate,
        ["status"] = s => s.Status,
        ["member"] = s => s.MemberProfile.User.FirstName,
        ["plan"] = s => s.MembershipPlan.Name,
        ["createdat"] = s => s.CreatedAt,
    };

    // ------------------------------------------------------------------ member

    public async Task<MySubscriptionStatusDto> GetMyStatusAsync(CancellationToken ct = default)
    {
        var memberId = await profile.GetMemberProfileIdAsync(ct);
        var today = clock.Today;
        var subs = await ProjectAsync(uow.Subscriptions.QueryNoTracking().Where(s => s.MemberProfileId == memberId), ct);

        var current = subs.Where(s => s.Status == SubscriptionStatus.Active && s.StartDate <= today && s.EndDate >= today)
            .MaxBy(s => s.EndDate);
        var upcoming = subs.Where(s => s.Status == SubscriptionStatus.Active && s.StartDate > today)
            .MinBy(s => s.StartDate);
        var pending = subs.Where(s => s.Status == SubscriptionStatus.Pending).MaxBy(s => s.CreatedAt);

        var coveredUntil = subs.Where(s => s.Status == SubscriptionStatus.Active && s.EndDate >= today)
            .Select(s => (DateOnly?)s.EndDate).Max();

        var alertDays = gymOptions.Value.RenewalAlertDays;
        return new MySubscriptionStatusDto
        {
            HasActiveSubscription = current != null,
            Current = current,
            Upcoming = upcoming,
            Pending = pending,
            RemainingDays = current != null && coveredUntil.HasValue ? coveredUntil.Value.DayNumber - today.DayNumber + 1 : 0,
            TotalDays = current != null ? current.EndDate.DayNumber - current.StartDate.DayNumber + 1 : 0,
            ShowRenewalAlert = current != null && upcoming == null && pending == null && current.DaysRemaining <= alertDays,
            RenewalAlertDays = alertDays
        };
    }

    public async Task<List<SubscriptionDto>> GetMyHistoryAsync(CancellationToken ct = default)
    {
        var memberId = await profile.GetMemberProfileIdAsync(ct);
        return await ProjectAsync(uow.Subscriptions.QueryNoTracking()
            .Where(s => s.MemberProfileId == memberId)
            .OrderByDescending(s => s.StartDate), ct);
    }

    public async Task<SubscriptionDto> RequestAsync(RequestSubscriptionRequest request, CancellationToken ct = default)
    {
        var memberId = await profile.GetMemberProfileIdAsync(ct);
        var plan = await GetActivePlanAsync(request.MembershipPlanId, ct);

        if (await uow.Subscriptions.AnyAsync(s => s.MemberProfileId == memberId && s.Status == SubscriptionStatus.Pending, ct))
            throw new ConflictException("You already have a pending subscription request. Please wait for it to be confirmed.");

        var start = await NextAvailableStartAsync(memberId, ct);
        var sub = new Subscription
        {
            MemberProfileId = memberId,
            MembershipPlanId = plan.Id,
            StartDate = start,
            EndDate = EndFor(start, plan),
            Status = SubscriptionStatus.Pending,
            Payments = [new Payment { Amount = plan.Price, Method = request.PaymentMethod, Status = PaymentStatus.Pending, PaymentDate = clock.UtcNow }]
        };
        await uow.Subscriptions.AddAsync(sub, ct);
        await uow.SaveChangesAsync(ct);
        return await GetDtoAsync(sub.Id, ct);
    }

    // ------------------------------------------------------------------ admin

    public async Task<PagedResult<SubscriptionDto>> GetAllAsync(SubscriptionQuery q, CancellationToken ct = default)
    {
        var today = clock.Today;
        var query = uow.Subscriptions.QueryNoTracking();

        if (q.Status.HasValue) query = query.Where(s => s.Status == q.Status);
        if (q.MemberProfileId.HasValue) query = query.Where(s => s.MemberProfileId == q.MemberProfileId);
        if (q.MembershipPlanId.HasValue) query = query.Where(s => s.MembershipPlanId == q.MembershipPlanId);
        if (q.ExpiringWithinDays.HasValue)
        {
            var limit = today.AddDays(q.ExpiringWithinDays.Value);
            query = query.Where(s => s.Status == SubscriptionStatus.Active && s.EndDate >= today && s.EndDate <= limit);
        }
        if (!string.IsNullOrWhiteSpace(q.Search))
        {
            var s = q.Search.Trim();
            query = query.Where(x => x.MemberProfile.User.FirstName.Contains(s) || x.MemberProfile.User.LastName.Contains(s) ||
                                     x.MemberProfile.User.Email!.Contains(s) || x.MembershipPlan.Name.Contains(s));
        }

        var page = await query.ApplySort(q, SortMap, s => s.CreatedAt, defaultDescending: true)
            .ProjectTo<SubscriptionDto>(mapper.ConfigurationProvider)
            .ToPagedResultAsync(q, ct);
        foreach (var dto in page.Items) SetDays(dto, today);
        return page;
    }

    public async Task<SubscriptionDto> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var dto = await GetDtoAsync(id, ct);
        if (!profile.IsAdmin) await profile.EnsureCanAccessMemberAsync(dto.MemberProfileId, ct);
        return dto;
    }

    public async Task<SubscriptionDto> CreateAsync(CreateSubscriptionRequest request, CancellationToken ct = default)
    {
        if (!await uow.Members.AnyAsync(m => m.Id == request.MemberProfileId, ct))
            throw new NotFoundException("Member", request.MemberProfileId);
        var plan = await GetActivePlanAsync(request.MembershipPlanId, ct);

        var start = request.StartDate ?? await NextAvailableStartAsync(request.MemberProfileId, ct);
        var end = EndFor(start, plan);

        if (request.ActivateNow && await OverlapsActiveAsync(request.MemberProfileId, start, end, null, ct))
            throw new ValidationException("startDate", "The selected period overlaps an existing active subscription.");

        var amount = request.AmountPaid ?? plan.Price;
        var sub = new Subscription
        {
            MemberProfileId = request.MemberProfileId,
            MembershipPlanId = plan.Id,
            StartDate = start,
            EndDate = end,
            Notes = request.Notes,
            Status = request.ActivateNow
                ? (end < clock.Today ? SubscriptionStatus.Expired : SubscriptionStatus.Active)
                : SubscriptionStatus.Pending
        };
        if (amount > 0)
        {
            sub.Payments.Add(new Payment
            {
                Amount = amount,
                Method = request.PaymentMethod,
                Status = request.ActivateNow ? PaymentStatus.Completed : PaymentStatus.Pending,
                PaymentDate = clock.UtcNow
            });
        }

        await uow.Subscriptions.AddAsync(sub, ct);
        await uow.SaveChangesAsync(ct);
        return await GetDtoAsync(sub.Id, ct);
    }

    public async Task<SubscriptionDto> ActivateAsync(int id, ActivateSubscriptionRequest request, CancellationToken ct = default)
    {
        var sub = await LoadTrackedAsync(id, ct);
        if (sub.Status != SubscriptionStatus.Pending)
            throw new BadRequestException("Only pending subscriptions can be activated.");

        var today = clock.Today;
        if (sub.StartDate < today || await OverlapsActiveAsync(sub.MemberProfileId, sub.StartDate, sub.EndDate, sub.Id, ct))
        {
            // Re-schedule the period so it starts today, or right after the current active membership.
            var start = await NextAvailableStartAsync(sub.MemberProfileId, ct, excludeId: sub.Id);
            sub.StartDate = start;
            sub.EndDate = EndFor(start, sub.MembershipPlan);
        }

        sub.Status = SubscriptionStatus.Active;
        if (request.MarkPaymentsCompleted)
        {
            foreach (var p in sub.Payments.Where(p => p.Status == PaymentStatus.Pending))
            {
                p.Status = PaymentStatus.Completed;
                p.PaymentDate = clock.UtcNow;
            }
        }

        await uow.SaveChangesAsync(ct);
        return await GetDtoAsync(id, ct);
    }

    public async Task<SubscriptionDto> RenewAsync(int id, RenewSubscriptionRequest request, CancellationToken ct = default)
    {
        var source = await uow.Subscriptions.GetByIdAsync(id, ct) ?? throw new NotFoundException("Subscription", id);
        if (source.Status == SubscriptionStatus.Pending)
            throw new BadRequestException("Activate or cancel the pending subscription instead of renewing it.");

        var plan = await GetActivePlanAsync(request.MembershipPlanId ?? source.MembershipPlanId, ct);
        var start = await NextAvailableStartAsync(source.MemberProfileId, ct);
        var amount = request.AmountPaid ?? plan.Price;

        var renewal = new Subscription
        {
            MemberProfileId = source.MemberProfileId,
            MembershipPlanId = plan.Id,
            StartDate = start,
            EndDate = EndFor(start, plan),
            Status = SubscriptionStatus.Active,
            Notes = request.Notes ?? $"Renewal of subscription #{source.Id}"
        };
        if (amount > 0)
            renewal.Payments.Add(new Payment { Amount = amount, Method = request.PaymentMethod, Status = PaymentStatus.Completed, PaymentDate = clock.UtcNow });

        await uow.Subscriptions.AddAsync(renewal, ct);
        await uow.SaveChangesAsync(ct);
        return await GetDtoAsync(renewal.Id, ct);
    }

    public async Task<SubscriptionDto> CancelAsync(int id, CancelSubscriptionRequest request, CancellationToken ct = default)
    {
        var sub = await LoadTrackedAsync(id, ct);
        if (sub.Status is SubscriptionStatus.Cancelled or SubscriptionStatus.Expired)
            throw new BadRequestException($"A {sub.Status.ToString().ToLowerInvariant()} subscription cannot be cancelled.");

        sub.Status = SubscriptionStatus.Cancelled;
        if (!string.IsNullOrWhiteSpace(request.Reason))
            sub.Notes = string.IsNullOrWhiteSpace(sub.Notes) ? $"Cancelled: {request.Reason}" : $"{sub.Notes}\nCancelled: {request.Reason}";

        foreach (var p in sub.Payments.Where(p => p.Status == PaymentStatus.Pending))
            p.Status = PaymentStatus.Failed;

        await uow.SaveChangesAsync(ct);
        return await GetDtoAsync(id, ct);
    }

    // ------------------------------------------------------------------ helpers

    private static DateOnly EndFor(DateOnly start, MembershipPlan plan) => start.AddMonths(plan.DurationInMonths).AddDays(-1);

    private async Task<MembershipPlan> GetActivePlanAsync(int planId, CancellationToken ct)
    {
        var plan = await uow.Plans.GetByIdAsync(planId, ct);
        if (plan == null || !plan.IsActive)
            throw new ValidationException("membershipPlanId", "The selected plan does not exist or is not available.");
        return plan;
    }

    /// <summary>Today, or the day after the member's latest active subscription ends (renewals queue up).</summary>
    private async Task<DateOnly> NextAvailableStartAsync(int memberId, CancellationToken ct, int? excludeId = null)
    {
        var today = clock.Today;
        var latestEnd = await uow.Subscriptions.QueryNoTracking()
            .Where(s => s.MemberProfileId == memberId && s.Status == SubscriptionStatus.Active && s.EndDate >= today && s.Id != excludeId)
            .Select(s => (DateOnly?)s.EndDate).MaxAsync(ct);
        return latestEnd.HasValue ? latestEnd.Value.AddDays(1) : today;
    }

    private Task<bool> OverlapsActiveAsync(int memberId, DateOnly start, DateOnly end, int? excludeId, CancellationToken ct) =>
        uow.Subscriptions.AnyAsync(s => s.MemberProfileId == memberId && s.Status == SubscriptionStatus.Active &&
                                        s.Id != excludeId && s.StartDate <= end && s.EndDate >= start, ct);

    private async Task<Subscription> LoadTrackedAsync(int id, CancellationToken ct) =>
        await uow.Subscriptions.Query()
            .Include(s => s.MembershipPlan).Include(s => s.Payments)
            .FirstOrDefaultAsync(s => s.Id == id, ct) ?? throw new NotFoundException("Subscription", id);

    private async Task<SubscriptionDto> GetDtoAsync(int id, CancellationToken ct) =>
        (await ProjectAsync(uow.Subscriptions.QueryNoTracking().Where(s => s.Id == id), ct)).FirstOrDefault()
        ?? throw new NotFoundException("Subscription", id);

    private async Task<List<SubscriptionDto>> ProjectAsync(IQueryable<Subscription> query, CancellationToken ct)
    {
        var list = await query.ProjectTo<SubscriptionDto>(mapper.ConfigurationProvider).ToListAsync(ct);
        var today = clock.Today;
        foreach (var dto in list) SetDays(dto, today);
        return list;
    }

    private static void SetDays(SubscriptionDto dto, DateOnly today) =>
        dto.DaysRemaining = dto.EndDate < today ? 0 :
            dto.EndDate.DayNumber - Math.Max(today.DayNumber, dto.StartDate.DayNumber) + 1;
}

// ================================================================== Payments

public interface IPaymentService
{
    Task<PagedResult<PaymentDto>> GetMyPaymentsAsync(QueryParameters query, CancellationToken ct = default);
    Task<PagedResult<PaymentDto>> GetAllAsync(PaymentQuery query, CancellationToken ct = default);
    Task<PaymentDto> CreateAsync(CreatePaymentRequest request, CancellationToken ct = default);
    Task<PaymentDto> UpdateStatusAsync(int id, PaymentStatus status, CancellationToken ct = default);
}

public class PaymentService(IUnitOfWork uow, IMapper mapper, ICurrentProfileService profile, IDateTimeProvider clock) : IPaymentService
{
    private static readonly Dictionary<string, Expression<Func<Payment, object>>> SortMap = new()
    {
        ["paymentdate"] = p => p.PaymentDate,
        ["amount"] = p => p.Amount,
        ["status"] = p => p.Status,
        ["method"] = p => p.Method,
        ["member"] = p => p.Subscription.MemberProfile.User.FirstName,
    };

    public async Task<PagedResult<PaymentDto>> GetMyPaymentsAsync(QueryParameters query, CancellationToken ct = default)
    {
        var memberId = await profile.GetMemberProfileIdAsync(ct);
        return await uow.Payments.QueryNoTracking()
            .Where(p => p.Subscription.MemberProfileId == memberId)
            .ApplySort(query, SortMap, p => p.PaymentDate, defaultDescending: true)
            .ProjectTo<PaymentDto>(mapper.ConfigurationProvider)
            .ToPagedResultAsync(query, ct);
    }

    public Task<PagedResult<PaymentDto>> GetAllAsync(PaymentQuery q, CancellationToken ct = default)
    {
        var query = uow.Payments.QueryNoTracking();
        if (q.Status.HasValue) query = query.Where(p => p.Status == q.Status);
        if (q.Method.HasValue) query = query.Where(p => p.Method == q.Method);
        if (q.MemberProfileId.HasValue) query = query.Where(p => p.Subscription.MemberProfileId == q.MemberProfileId);
        if (q.From.HasValue)
        {
            var from = q.From.Value.ToDateTime(TimeOnly.MinValue);
            query = query.Where(p => p.PaymentDate >= from);
        }
        if (q.To.HasValue)
        {
            var to = q.To.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);
            query = query.Where(p => p.PaymentDate < to);
        }
        if (!string.IsNullOrWhiteSpace(q.Search))
        {
            var s = q.Search.Trim();
            query = query.Where(p => p.Subscription.MemberProfile.User.FirstName.Contains(s) ||
                                     p.Subscription.MemberProfile.User.LastName.Contains(s) ||
                                     (p.TransactionReference != null && p.TransactionReference.Contains(s)));
        }

        return query.ApplySort(q, SortMap, p => p.PaymentDate, defaultDescending: true)
            .ProjectTo<PaymentDto>(mapper.ConfigurationProvider)
            .ToPagedResultAsync(q, ct);
    }

    public async Task<PaymentDto> CreateAsync(CreatePaymentRequest request, CancellationToken ct = default)
    {
        if (!await uow.Subscriptions.AnyAsync(s => s.Id == request.SubscriptionId, ct))
            throw new NotFoundException("Subscription", request.SubscriptionId);

        var payment = new Payment
        {
            SubscriptionId = request.SubscriptionId,
            Amount = request.Amount,
            Method = request.Method,
            Status = request.Status,
            PaymentDate = request.PaymentDate?.ToUniversalTime() ?? clock.UtcNow,
            TransactionReference = request.TransactionReference,
            Notes = request.Notes
        };
        await uow.Payments.AddAsync(payment, ct);
        await uow.SaveChangesAsync(ct);
        return await GetAsync(payment.Id, ct);
    }

    public async Task<PaymentDto> UpdateStatusAsync(int id, PaymentStatus status, CancellationToken ct = default)
    {
        var payment = await uow.Payments.GetByIdAsync(id, ct) ?? throw new NotFoundException("Payment", id);
        payment.Status = status;
        await uow.SaveChangesAsync(ct);
        return await GetAsync(id, ct);
    }

    private async Task<PaymentDto> GetAsync(int id, CancellationToken ct) =>
        await uow.Payments.QueryNoTracking().Where(p => p.Id == id)
            .ProjectTo<PaymentDto>(mapper.ConfigurationProvider)
            .FirstAsync(ct);
}
