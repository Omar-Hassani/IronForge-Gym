using AutoMapper;
using FluentValidation;
using GymApp.Application.Common.Models;
using GymApp.Domain.Entities;

namespace GymApp.Application.Features.Trainers;

// ------------------------------------------------------------------ DTOs

/// <summary>Public trainer card (no private contact data).</summary>
public class TrainerDto
{
    public int Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string Bio { get; set; } = string.Empty;
    public string Specialty { get; set; } = string.Empty;
    public int YearsOfExperience { get; set; }
    public string? PhotoUrl { get; set; }
    public string? InstagramUrl { get; set; }
    public string? FacebookUrl { get; set; }
    public string? TwitterUrl { get; set; }
    public string? YoutubeUrl { get; set; }
    public bool IsActive { get; set; }
}

public class TrainerClassDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public DayOfWeek DayOfWeek { get; set; }
    public TimeOnly StartTime { get; set; }
    public int DurationMinutes { get; set; }
    public string? Location { get; set; }
}

public class TrainerDetailDto : TrainerDto
{
    public List<TrainerClassDto> Classes { get; set; } = [];
}

/// <summary>Admin view including account information.</summary>
public class TrainerAdminDto : TrainerDto
{
    public string UserId { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public int MembersCount { get; set; }
    public int ClassesCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class TrainerQuery : QueryParameters
{
    public string? Specialty { get; set; }
    public bool? IsActive { get; set; }
}

// ------------------------------------------------------------------ Requests

public class TrainerProfileFields
{
    public string Bio { get; set; } = string.Empty;
    public string Specialty { get; set; } = string.Empty;
    public int YearsOfExperience { get; set; }
    public string? PhotoUrl { get; set; }
    public string? InstagramUrl { get; set; }
    public string? FacebookUrl { get; set; }
    public string? TwitterUrl { get; set; }
    public string? YoutubeUrl { get; set; }
}

public class CreateTrainerRequest : TrainerProfileFields
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string Password { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

public class UpdateTrainerRequest : TrainerProfileFields
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public bool IsActive { get; set; } = true;
}

/// <summary>Fields a trainer can edit on their own public profile.</summary>
public class UpdateMyTrainerProfileRequest
{
    public string Bio { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string? PhotoUrl { get; set; }
    public string? InstagramUrl { get; set; }
    public string? FacebookUrl { get; set; }
    public string? TwitterUrl { get; set; }
    public string? YoutubeUrl { get; set; }
}

// ------------------------------------------------------------------ Validators

internal static class UrlRules
{
    public static bool BeValidUrlOrEmpty(string? url) =>
        string.IsNullOrWhiteSpace(url) ||
        url.StartsWith("/uploads/") ||
        (Uri.TryCreate(url, UriKind.Absolute, out var u) && (u.Scheme == Uri.UriSchemeHttp || u.Scheme == Uri.UriSchemeHttps));
}

public abstract class TrainerProfileFieldsValidator<T> : AbstractValidator<T> where T : TrainerProfileFields
{
    protected TrainerProfileFieldsValidator()
    {
        RuleFor(x => x.Bio).NotEmpty().MaximumLength(2000);
        RuleFor(x => x.Specialty).NotEmpty().MaximumLength(100);
        RuleFor(x => x.YearsOfExperience).InclusiveBetween(0, 60);
        RuleFor(x => x.PhotoUrl).MaximumLength(500).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid image URL.");
        RuleFor(x => x.InstagramUrl).MaximumLength(300).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid URL.");
        RuleFor(x => x.FacebookUrl).MaximumLength(300).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid URL.");
        RuleFor(x => x.TwitterUrl).MaximumLength(300).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid URL.");
        RuleFor(x => x.YoutubeUrl).MaximumLength(300).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid URL.");
    }
}

public class CreateTrainerRequestValidator : TrainerProfileFieldsValidator<CreateTrainerRequest>
{
    public CreateTrainerRequestValidator()
    {
        RuleFor(x => x.FirstName).NotEmpty().MaximumLength(50);
        RuleFor(x => x.LastName).NotEmpty().MaximumLength(50);
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(256);
        RuleFor(x => x.PhoneNumber).MaximumLength(20);
        RuleFor(x => x.Password).NotEmpty().MinimumLength(8);
    }
}

public class UpdateTrainerRequestValidator : TrainerProfileFieldsValidator<UpdateTrainerRequest>
{
    public UpdateTrainerRequestValidator()
    {
        RuleFor(x => x.FirstName).NotEmpty().MaximumLength(50);
        RuleFor(x => x.LastName).NotEmpty().MaximumLength(50);
        RuleFor(x => x.PhoneNumber).MaximumLength(20);
    }
}

public class UpdateMyTrainerProfileRequestValidator : AbstractValidator<UpdateMyTrainerProfileRequest>
{
    public UpdateMyTrainerProfileRequestValidator()
    {
        RuleFor(x => x.Bio).NotEmpty().MaximumLength(2000);
        RuleFor(x => x.PhoneNumber).MaximumLength(20);
        RuleFor(x => x.PhotoUrl).MaximumLength(500).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid image URL.");
        RuleFor(x => x.InstagramUrl).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid URL.");
        RuleFor(x => x.FacebookUrl).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid URL.");
        RuleFor(x => x.TwitterUrl).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid URL.");
        RuleFor(x => x.YoutubeUrl).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid URL.");
    }
}

// ------------------------------------------------------------------ Mapping

public class TrainerMappingProfile : Profile
{
    public TrainerMappingProfile()
    {
        CreateMap<Trainer, TrainerDto>()
            .ForMember(d => d.FirstName, o => o.MapFrom(s => s.User.FirstName))
            .ForMember(d => d.LastName, o => o.MapFrom(s => s.User.LastName))
            .ForMember(d => d.FullName, o => o.MapFrom(s => s.User.FirstName + " " + s.User.LastName));

        CreateMap<Trainer, TrainerDetailDto>()
            .IncludeBase<Trainer, TrainerDto>()
            .ForMember(d => d.Classes, o => o.MapFrom(s => s.Classes.Where(c => c.IsActive)
                .OrderBy(c => c.DayOfWeek).ThenBy(c => c.StartTime)));

        CreateMap<Trainer, TrainerAdminDto>()
            .IncludeBase<Trainer, TrainerDto>()
            .ForMember(d => d.Email, o => o.MapFrom(s => s.User.Email))
            .ForMember(d => d.PhoneNumber, o => o.MapFrom(s => s.User.PhoneNumber))
            .ForMember(d => d.MembersCount, o => o.MapFrom(s => s.AssignedMembers.Count))
            .ForMember(d => d.ClassesCount, o => o.MapFrom(s => s.Classes.Count));

        CreateMap<GymClass, TrainerClassDto>();

        CreateMap<CreateTrainerRequest, Trainer>()
            .ForMember(d => d.Id, o => o.Ignore())
            .ForMember(d => d.User, o => o.Ignore())
            .ForMember(d => d.UserId, o => o.Ignore());
        CreateMap<UpdateTrainerRequest, Trainer>()
            .ForMember(d => d.Id, o => o.Ignore())
            .ForMember(d => d.User, o => o.Ignore())
            .ForMember(d => d.UserId, o => o.Ignore());
        CreateMap<UpdateMyTrainerProfileRequest, Trainer>()
            .ForMember(d => d.Id, o => o.Ignore())
            .ForMember(d => d.User, o => o.Ignore())
            .ForMember(d => d.UserId, o => o.Ignore());
    }
}
