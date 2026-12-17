using AutoMapper;
using FluentValidation;
using GymApp.Application.Common.Models;
using GymApp.Application.Features.Trainers;
using GymApp.Domain.Entities;
using GymApp.Domain.Enums;

namespace GymApp.Application.Features.Catalog;

// ================================================================== Membership plans

public class MembershipPlanDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int DurationInMonths { get; set; }
    public decimal Price { get; set; }
    public decimal MonthlyPrice => DurationInMonths > 0 ? Math.Round(Price / DurationInMonths, 2) : Price;
    public List<string> Features { get; set; } = [];
    public bool IsActive { get; set; }
    public bool IsPopular { get; set; }
    public int DisplayOrder { get; set; }
}

public class UpsertMembershipPlanRequest
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int DurationInMonths { get; set; }
    public decimal Price { get; set; }
    public List<string> Features { get; set; } = [];
    public bool IsActive { get; set; } = true;
    public bool IsPopular { get; set; }
    public int DisplayOrder { get; set; }
}

public class UpsertMembershipPlanRequestValidator : AbstractValidator<UpsertMembershipPlanRequest>
{
    public UpsertMembershipPlanRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Description).MaximumLength(1000);
        RuleFor(x => x.DurationInMonths).InclusiveBetween(1, 36);
        RuleFor(x => x.Price).GreaterThanOrEqualTo(0).LessThan(1_000_000);
        RuleFor(x => x.Features).NotNull().Must(f => f.Count <= 20).WithMessage("A plan can have at most 20 features.");
        RuleForEach(x => x.Features).NotEmpty().MaximumLength(150);
        RuleFor(x => x.DisplayOrder).InclusiveBetween(0, 1000);
    }
}

// ================================================================== Training programs

public class TrainingProgramDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public ProgramLevel Level { get; set; }
    public ProgramGoal Goal { get; set; }
    public string Description { get; set; } = string.Empty;
    public string? ImageUrl { get; set; }
    public int DurationWeeks { get; set; }
    public int SessionsPerWeek { get; set; }
    public bool IsActive { get; set; }
}

public class TrainingProgramQuery : QueryParameters
{
    public ProgramGoal? Goal { get; set; }
    public ProgramLevel? Level { get; set; }
    /// <summary>Admin only: include inactive programs.</summary>
    public bool IncludeInactive { get; set; }
}

public class UpsertTrainingProgramRequest
{
    public string Name { get; set; } = string.Empty;
    public ProgramLevel Level { get; set; }
    public ProgramGoal Goal { get; set; }
    public string Description { get; set; } = string.Empty;
    public string? ImageUrl { get; set; }
    public int DurationWeeks { get; set; }
    public int SessionsPerWeek { get; set; }
    public bool IsActive { get; set; } = true;
}

public class UpsertTrainingProgramRequestValidator : AbstractValidator<UpsertTrainingProgramRequest>
{
    public UpsertTrainingProgramRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(150);
        RuleFor(x => x.Level).IsInEnum();
        RuleFor(x => x.Goal).IsInEnum();
        RuleFor(x => x.Description).NotEmpty().MaximumLength(4000);
        RuleFor(x => x.ImageUrl).MaximumLength(500).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid image URL.");
        RuleFor(x => x.DurationWeeks).InclusiveBetween(1, 104);
        RuleFor(x => x.SessionsPerWeek).InclusiveBetween(1, 14);
    }
}

// ================================================================== Exercises

public class ExerciseDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public MuscleGroup MuscleGroup { get; set; }
    public string? Description { get; set; }
    public string? Equipment { get; set; }
    public string? ImageUrl { get; set; }
    public string? VideoUrl { get; set; }
}

public class ExerciseQuery : QueryParameters
{
    public MuscleGroup? MuscleGroup { get; set; }
}

public class UpsertExerciseRequest
{
    public string Name { get; set; } = string.Empty;
    public MuscleGroup MuscleGroup { get; set; }
    public string? Description { get; set; }
    public string? Equipment { get; set; }
    public string? ImageUrl { get; set; }
    public string? VideoUrl { get; set; }
}

public class UpsertExerciseRequestValidator : AbstractValidator<UpsertExerciseRequest>
{
    public UpsertExerciseRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(150);
        RuleFor(x => x.MuscleGroup).IsInEnum();
        RuleFor(x => x.Description).MaximumLength(2000);
        RuleFor(x => x.Equipment).MaximumLength(100);
        RuleFor(x => x.ImageUrl).MaximumLength(500).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid image URL.");
        RuleFor(x => x.VideoUrl).MaximumLength(500).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid video URL.");
    }
}

// ================================================================== Mapping

public class CatalogMappingProfile : Profile
{
    public CatalogMappingProfile()
    {
        CreateMap<MembershipPlan, MembershipPlanDto>();
        CreateMap<UpsertMembershipPlanRequest, MembershipPlan>();

        CreateMap<TrainingProgram, TrainingProgramDto>();
        CreateMap<UpsertTrainingProgramRequest, TrainingProgram>();

        CreateMap<Exercise, ExerciseDto>();
        CreateMap<UpsertExerciseRequest, Exercise>();
    }
}
