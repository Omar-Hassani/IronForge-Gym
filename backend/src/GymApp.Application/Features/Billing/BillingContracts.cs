using AutoMapper;
using FluentValidation;
using GymApp.Application.Common.Models;
using GymApp.Domain.Entities;
using GymApp.Domain.Enums;

namespace GymApp.Application.Features.Billing;

// ================================================================== Subscriptions

public class SubscriptionDto
{
    public int Id { get; set; }
    public int MemberProfileId { get; set; }
    public string MemberName { get; set; } = string.Empty;
    public string MemberEmail { get; set; } = string.Empty;
    public string? MemberPhone { get; set; }
    public int MembershipPlanId { get; set; }
    public string PlanName { get; set; } = string.Empty;
    public int DurationInMonths { get; set; }
    public decimal PlanPrice { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public SubscriptionStatus Status { get; set; }
    public string? Notes { get; set; }
    public decimal TotalPaid { get; set; }
    public DateTime CreatedAt { get; set; }

    /// <summary>Days left until EndDate (0 when ended). Computed for the gym's local "today".</summary>
    public int DaysRemaining { get; set; }
}

/// <summary>Member dashboard summary of their membership.</summary>
public class MySubscriptionStatusDto
{
    public bool HasActiveSubscription { get; set; }
    public SubscriptionDto? Current { get; set; }
    public SubscriptionDto? Upcoming { get; set; }
    public SubscriptionDto? Pending { get; set; }

    /// <summary>Total days covered, including an already-paid upcoming renewal.</summary>
    public int RemainingDays { get; set; }
    public int TotalDays { get; set; }

    /// <summary>True when the membership ends within the alert window and no renewal is queued.</summary>
    public bool ShowRenewalAlert { get; set; }
    public int RenewalAlertDays { get; set; }
}

public class SubscriptionQuery : QueryParameters
{
    public SubscriptionStatus? Status { get; set; }
    public int? MemberProfileId { get; set; }
    public int? MembershipPlanId { get; set; }

    /// <summary>Only active subscriptions ending within N days.</summary>
    public int? ExpiringWithinDays { get; set; }
}

public class RequestSubscriptionRequest
{
    public int MembershipPlanId { get; set; }
    public PaymentMethod PaymentMethod { get; set; }
}

public class CreateSubscriptionRequest
{
    public int MemberProfileId { get; set; }
    public int MembershipPlanId { get; set; }
    public DateOnly? StartDate { get; set; }
    public PaymentMethod PaymentMethod { get; set; }

    /// <summary>Amount collected; defaults to the plan price.</summary>
    public decimal? AmountPaid { get; set; }

    /// <summary>Activate immediately and record the payment as completed.</summary>
    public bool ActivateNow { get; set; } = true;
    public string? Notes { get; set; }
}

public class RenewSubscriptionRequest
{
    /// <summary>Optional: switch plan on renewal. Defaults to the same plan.</summary>
    public int? MembershipPlanId { get; set; }
    public PaymentMethod PaymentMethod { get; set; }
    public decimal? AmountPaid { get; set; }
    public string? Notes { get; set; }
}

public class ActivateSubscriptionRequest
{
    /// <summary>Mark pending payments of this subscription as completed.</summary>
    public bool MarkPaymentsCompleted { get; set; } = true;
}

public class CancelSubscriptionRequest
{
    public string? Reason { get; set; }
}

public class RequestSubscriptionRequestValidator : AbstractValidator<RequestSubscriptionRequest>
{
    public RequestSubscriptionRequestValidator()
    {
        RuleFor(x => x.MembershipPlanId).GreaterThan(0);
        RuleFor(x => x.PaymentMethod).IsInEnum();
    }
}

public class CreateSubscriptionRequestValidator : AbstractValidator<CreateSubscriptionRequest>
{
    public CreateSubscriptionRequestValidator()
    {
        RuleFor(x => x.MemberProfileId).GreaterThan(0);
        RuleFor(x => x.MembershipPlanId).GreaterThan(0);
        RuleFor(x => x.PaymentMethod).IsInEnum();
        RuleFor(x => x.AmountPaid).GreaterThanOrEqualTo(0).When(x => x.AmountPaid.HasValue);
        RuleFor(x => x.Notes).MaximumLength(1000);
    }
}

public class RenewSubscriptionRequestValidator : AbstractValidator<RenewSubscriptionRequest>
{
    public RenewSubscriptionRequestValidator()
    {
        RuleFor(x => x.MembershipPlanId).GreaterThan(0).When(x => x.MembershipPlanId.HasValue);
        RuleFor(x => x.PaymentMethod).IsInEnum();
        RuleFor(x => x.AmountPaid).GreaterThanOrEqualTo(0).When(x => x.AmountPaid.HasValue);
        RuleFor(x => x.Notes).MaximumLength(1000);
    }
}

public class CancelSubscriptionRequestValidator : AbstractValidator<CancelSubscriptionRequest>
{
    public CancelSubscriptionRequestValidator() => RuleFor(x => x.Reason).MaximumLength(500);
}

// ================================================================== Payments

public class PaymentDto
{
    public int Id { get; set; }
    public int SubscriptionId { get; set; }
    public int MemberProfileId { get; set; }
    public string MemberName { get; set; } = string.Empty;
    public string PlanName { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public DateTime PaymentDate { get; set; }
    public PaymentMethod Method { get; set; }
    public PaymentStatus Status { get; set; }
    public string? TransactionReference { get; set; }
    public string? Notes { get; set; }
}

public class PaymentQuery : QueryParameters
{
    public PaymentStatus? Status { get; set; }
    public PaymentMethod? Method { get; set; }
    public DateOnly? From { get; set; }
    public DateOnly? To { get; set; }
    public int? MemberProfileId { get; set; }
}

public class CreatePaymentRequest
{
    public int SubscriptionId { get; set; }
    public decimal Amount { get; set; }
    public PaymentMethod Method { get; set; }
    public PaymentStatus Status { get; set; } = PaymentStatus.Completed;
    public DateTime? PaymentDate { get; set; }
    public string? TransactionReference { get; set; }
    public string? Notes { get; set; }
}

public record UpdatePaymentStatusRequest(PaymentStatus Status);

public class CreatePaymentRequestValidator : AbstractValidator<CreatePaymentRequest>
{
    public CreatePaymentRequestValidator()
    {
        RuleFor(x => x.SubscriptionId).GreaterThan(0);
        RuleFor(x => x.Amount).GreaterThan(0).LessThan(1_000_000);
        RuleFor(x => x.Method).IsInEnum();
        RuleFor(x => x.Status).IsInEnum();
        RuleFor(x => x.PaymentDate).LessThanOrEqualTo(_ => DateTime.UtcNow.AddDays(1)).When(x => x.PaymentDate.HasValue)
            .WithMessage("Payment date cannot be in the future.");
        RuleFor(x => x.TransactionReference).MaximumLength(100);
        RuleFor(x => x.Notes).MaximumLength(500);
    }
}

public class UpdatePaymentStatusRequestValidator : AbstractValidator<UpdatePaymentStatusRequest>
{
    public UpdatePaymentStatusRequestValidator() => RuleFor(x => x.Status).IsInEnum();
}

// ================================================================== Mapping

public class BillingMappingProfile : Profile
{
    public BillingMappingProfile()
    {
        CreateMap<Subscription, SubscriptionDto>()
            .ForMember(d => d.MemberName, o => o.MapFrom(s => s.MemberProfile.User.FirstName + " " + s.MemberProfile.User.LastName))
            .ForMember(d => d.MemberEmail, o => o.MapFrom(s => s.MemberProfile.User.Email))
            .ForMember(d => d.MemberPhone, o => o.MapFrom(s => s.MemberProfile.User.PhoneNumber))
            .ForMember(d => d.PlanName, o => o.MapFrom(s => s.MembershipPlan.Name))
            .ForMember(d => d.DurationInMonths, o => o.MapFrom(s => s.MembershipPlan.DurationInMonths))
            .ForMember(d => d.PlanPrice, o => o.MapFrom(s => s.MembershipPlan.Price))
            .ForMember(d => d.TotalPaid, o => o.MapFrom(s =>
                s.Payments.Where(p => p.Status == PaymentStatus.Completed).Sum(p => (decimal?)p.Amount) ?? 0))
            .ForMember(d => d.DaysRemaining, o => o.Ignore());

        CreateMap<Payment, PaymentDto>()
            .ForMember(d => d.MemberProfileId, o => o.MapFrom(s => s.Subscription.MemberProfileId))
            .ForMember(d => d.MemberName, o => o.MapFrom(s =>
                s.Subscription.MemberProfile.User.FirstName + " " + s.Subscription.MemberProfile.User.LastName))
            .ForMember(d => d.PlanName, o => o.MapFrom(s => s.Subscription.MembershipPlan.Name));
    }
}
