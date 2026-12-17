using AutoMapper;
using FluentValidation;
using GymApp.Application.Common.Models;
using GymApp.Application.Features.Trainers;
using GymApp.Domain.Entities;
using GymApp.Domain.Enums;

namespace GymApp.Application.Features.Members;

/// <summary>Computed membership state of a member.</summary>
public enum MembershipState { None, Active, Pending, Expired }

public class MemberListDto
{
    public int Id { get; set; }
    public string UserId { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string? ProfileImageUrl { get; set; }
    public Gender? Gender { get; set; }
    public FitnessGoal? Goal { get; set; }
    public int? AssignedTrainerId { get; set; }
    public string? AssignedTrainerName { get; set; }
    public bool IsActive { get; set; }
    public DateTime JoinedAt { get; set; }
    public MembershipState MembershipState { get; set; }
    public string? CurrentPlanName { get; set; }
    public DateOnly? SubscriptionEndDate { get; set; }
}

public class MemberDetailDto : MemberListDto
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public decimal? HeightCm { get; set; }
    public decimal? WeightKg { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public int? Age { get; set; }
    public decimal? Bmi => HeightCm is > 0 && WeightKg is > 0
        ? Math.Round(WeightKg.Value / (HeightCm.Value / 100m * (HeightCm.Value / 100m)), 1)
        : null;
}

public class MemberQuery : QueryParameters
{
    public int? TrainerId { get; set; }
    public MembershipState? MembershipState { get; set; }
    public bool? IsActive { get; set; }
}

// ------------------------------------------------------------------ Requests

public class MemberBodyFields
{
    public decimal? HeightCm { get; set; }
    public decimal? WeightKg { get; set; }
    public FitnessGoal? Goal { get; set; }
    public Gender? Gender { get; set; }
    public DateOnly? DateOfBirth { get; set; }
}

public class CreateMemberRequest : MemberBodyFields
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string Password { get; set; } = string.Empty;
    public int? AssignedTrainerId { get; set; }
}

public class UpdateMemberRequest : MemberBodyFields
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public int? AssignedTrainerId { get; set; }
    public bool IsActive { get; set; } = true;
}

public class UpdateMyProfileRequest : MemberBodyFields
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string? ProfileImageUrl { get; set; }
}

public record AssignTrainerRequest(int? TrainerId);

public abstract class MemberBodyFieldsValidator<T> : AbstractValidator<T> where T : MemberBodyFields
{
    protected MemberBodyFieldsValidator()
    {
        RuleFor(x => x.HeightCm).InclusiveBetween(80, 260).When(x => x.HeightCm.HasValue);
        RuleFor(x => x.WeightKg).InclusiveBetween(20, 400).When(x => x.WeightKg.HasValue);
        RuleFor(x => x.Goal).IsInEnum().When(x => x.Goal.HasValue);
        RuleFor(x => x.Gender).IsInEnum().When(x => x.Gender.HasValue);
        RuleFor(x => x.DateOfBirth)
            .Must(d => d!.Value <= DateOnly.FromDateTime(DateTime.UtcNow.AddYears(-10)) &&
                       d.Value >= DateOnly.FromDateTime(DateTime.UtcNow.AddYears(-100)))
            .When(x => x.DateOfBirth.HasValue)
            .WithMessage("Date of birth must correspond to an age between 10 and 100.");
    }
}

public class CreateMemberRequestValidator : MemberBodyFieldsValidator<CreateMemberRequest>
{
    public CreateMemberRequestValidator()
    {
        RuleFor(x => x.FirstName).NotEmpty().MaximumLength(50);
        RuleFor(x => x.LastName).NotEmpty().MaximumLength(50);
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(256);
        RuleFor(x => x.PhoneNumber).MaximumLength(20);
        RuleFor(x => x.Password).NotEmpty().MinimumLength(8);
    }
}

public class UpdateMemberRequestValidator : MemberBodyFieldsValidator<UpdateMemberRequest>
{
    public UpdateMemberRequestValidator()
    {
        RuleFor(x => x.FirstName).NotEmpty().MaximumLength(50);
        RuleFor(x => x.LastName).NotEmpty().MaximumLength(50);
        RuleFor(x => x.PhoneNumber).MaximumLength(20);
    }
}

public class UpdateMyProfileRequestValidator : MemberBodyFieldsValidator<UpdateMyProfileRequest>
{
    public UpdateMyProfileRequestValidator()
    {
        RuleFor(x => x.FirstName).NotEmpty().MaximumLength(50);
        RuleFor(x => x.LastName).NotEmpty().MaximumLength(50);
        RuleFor(x => x.PhoneNumber).MaximumLength(20);
        RuleFor(x => x.ProfileImageUrl).MaximumLength(500).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid image URL.");
    }
}

// ------------------------------------------------------------------ Mapping

public class MemberMappingProfile : Profile
{
    public MemberMappingProfile()
    {
        // Parameter supplied at projection time: ProjectTo<T>(config, new { today }).
        DateOnly today = default;

        CreateMap<MemberProfile, MemberListDto>()
            .ForMember(d => d.FullName, o => o.MapFrom(s => s.User.FirstName + " " + s.User.LastName))
            .ForMember(d => d.Email, o => o.MapFrom(s => s.User.Email))
            .ForMember(d => d.PhoneNumber, o => o.MapFrom(s => s.User.PhoneNumber))
            .ForMember(d => d.ProfileImageUrl, o => o.MapFrom(s => s.User.ProfileImageUrl))
            .ForMember(d => d.IsActive, o => o.MapFrom(s => s.User.IsActive))
            .ForMember(d => d.JoinedAt, o => o.MapFrom(s => s.User.CreatedAt))
            .ForMember(d => d.AssignedTrainerName, o => o.MapFrom(s =>
                s.AssignedTrainer != null ? s.AssignedTrainer.User.FirstName + " " + s.AssignedTrainer.User.LastName : null))
            .ForMember(d => d.MembershipState, o => o.MapFrom(s =>
                s.Subscriptions.Any(x => x.Status == SubscriptionStatus.Active && x.StartDate <= today && x.EndDate >= today)
                    ? MembershipState.Active
                    : s.Subscriptions.Any(x => x.Status == SubscriptionStatus.Pending)
                        ? MembershipState.Pending
                        : s.Subscriptions.Any()
                            ? MembershipState.Expired
                            : MembershipState.None))
            .ForMember(d => d.CurrentPlanName, o => o.MapFrom(s => s.Subscriptions
                .Where(x => x.Status == SubscriptionStatus.Active && x.StartDate <= today && x.EndDate >= today)
                .OrderByDescending(x => x.EndDate).Select(x => x.MembershipPlan.Name).FirstOrDefault()))
            .ForMember(d => d.SubscriptionEndDate, o => o.MapFrom(s => s.Subscriptions
                .Where(x => x.Status == SubscriptionStatus.Active)
                .OrderByDescending(x => x.EndDate).Select(x => (DateOnly?)x.EndDate).FirstOrDefault()));

        CreateMap<MemberProfile, MemberDetailDto>()
            .IncludeBase<MemberProfile, MemberListDto>()
            .ForMember(d => d.FirstName, o => o.MapFrom(s => s.User.FirstName))
            .ForMember(d => d.LastName, o => o.MapFrom(s => s.User.LastName))
            .ForMember(d => d.Age, o => o.Ignore());

        // Request -> entity: body fields (and AssignedTrainerId where present) map by name.
        CreateMap<CreateMemberRequest, MemberProfile>();
        CreateMap<UpdateMemberRequest, MemberProfile>();
        CreateMap<UpdateMyProfileRequest, MemberProfile>();
    }
}
