using AutoMapper;
using FluentValidation;
using GymApp.Domain.Entities;
using GymApp.Domain.Enums;

namespace GymApp.Application.Features.Plans;

// ================================================================== Workout plans

public class WorkoutExerciseDto
{
    public int Id { get; set; }
    public int ExerciseId { get; set; }
    public string ExerciseName { get; set; } = string.Empty;
    public MuscleGroup MuscleGroup { get; set; }
    public string? ImageUrl { get; set; }
    public string? VideoUrl { get; set; }
    public int Sets { get; set; }
    public string Reps { get; set; } = string.Empty;
    public int RestSeconds { get; set; }
    public string? Notes { get; set; }
    public int Order { get; set; }
}

public class WorkoutDayDto
{
    public int Id { get; set; }
    public DayOfWeek DayOfWeek { get; set; }
    public string Title { get; set; } = string.Empty;
    public bool IsRestDay { get; set; }
    public List<WorkoutExerciseDto> Exercises { get; set; } = [];
}

public class WorkoutPlanSummaryDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly? EndDate { get; set; }
    public bool IsActive { get; set; }
    public int MemberProfileId { get; set; }
    public string MemberName { get; set; } = string.Empty;
    public int TrainerId { get; set; }
    public string TrainerName { get; set; } = string.Empty;
    public int TrainingDays { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class WorkoutPlanDto : WorkoutPlanSummaryDto
{
    public string? Notes { get; set; }
    public List<WorkoutDayDto> Days { get; set; } = [];
}

public class TodayWorkoutDto
{
    public DateOnly Date { get; set; }
    public DayOfWeek DayOfWeek { get; set; }
    public bool HasPlan { get; set; }
    public int? WorkoutPlanId { get; set; }
    public string? PlanTitle { get; set; }
    public WorkoutDayDto? Day { get; set; }
}

public class UpsertWorkoutExerciseRequest
{
    public int ExerciseId { get; set; }
    public int Sets { get; set; }
    public string Reps { get; set; } = string.Empty;
    public int RestSeconds { get; set; }
    public string? Notes { get; set; }
    public int Order { get; set; }
}

public class UpsertWorkoutDayRequest
{
    public DayOfWeek DayOfWeek { get; set; }
    public string Title { get; set; } = string.Empty;
    public bool IsRestDay { get; set; }
    public List<UpsertWorkoutExerciseRequest> Exercises { get; set; } = [];
}

public class UpsertWorkoutPlanRequest
{
    public int MemberProfileId { get; set; }

    /// <summary>Admin only; trainers always create plans as themselves.</summary>
    public int? TrainerId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly? EndDate { get; set; }
    public bool IsActive { get; set; } = true;
    public List<UpsertWorkoutDayRequest> Days { get; set; } = [];
}

public class UpsertWorkoutPlanRequestValidator : AbstractValidator<UpsertWorkoutPlanRequest>
{
    public UpsertWorkoutPlanRequestValidator()
    {
        RuleFor(x => x.MemberProfileId).GreaterThan(0);
        RuleFor(x => x.Title).NotEmpty().MaximumLength(150);
        RuleFor(x => x.Notes).MaximumLength(2000);
        RuleFor(x => x.EndDate).GreaterThanOrEqualTo(x => x.StartDate).When(x => x.EndDate.HasValue)
            .WithMessage("End date must be after the start date.");
        RuleFor(x => x.Days).NotEmpty().WithMessage("Add at least one day.")
            .Must(d => d.Count <= 7).WithMessage("A plan can have at most 7 days.")
            .Must(d => d.Select(x => x.DayOfWeek).Distinct().Count() == d.Count).WithMessage("Each day of the week can appear only once.");

        RuleForEach(x => x.Days).ChildRules(day =>
        {
            day.RuleFor(d => d.DayOfWeek).IsInEnum();
            day.RuleFor(d => d.Title).NotEmpty().MaximumLength(100);
            day.RuleFor(d => d.Exercises).NotEmpty().When(d => !d.IsRestDay)
                .WithMessage("A training day needs at least one exercise.");
            day.RuleFor(d => d.Exercises).Must(e => e.Count <= 20).WithMessage("At most 20 exercises per day.");
            day.RuleForEach(d => d.Exercises).ChildRules(ex =>
            {
                ex.RuleFor(e => e.ExerciseId).GreaterThan(0);
                ex.RuleFor(e => e.Sets).InclusiveBetween(1, 20);
                ex.RuleFor(e => e.Reps).NotEmpty().MaximumLength(20);
                ex.RuleFor(e => e.RestSeconds).InclusiveBetween(0, 900);
                ex.RuleFor(e => e.Notes).MaximumLength(500);
            });
        });
    }
}

// ================================================================== Nutrition plans

public class MealDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public TimeOnly? Time { get; set; }
    public string Description { get; set; } = string.Empty;
    public int Calories { get; set; }
    public decimal ProteinGrams { get; set; }
    public decimal CarbsGrams { get; set; }
    public decimal FatGrams { get; set; }
    public int Order { get; set; }
}

public class NutritionPlanSummaryDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public int? DailyCalories { get; set; }
    public DateOnly StartDate { get; set; }
    public bool IsActive { get; set; }
    public int MemberProfileId { get; set; }
    public string MemberName { get; set; } = string.Empty;
    public int TrainerId { get; set; }
    public string TrainerName { get; set; } = string.Empty;
    public int MealsCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class NutritionPlanDto : NutritionPlanSummaryDto
{
    public string? Notes { get; set; }
    public List<MealDto> Meals { get; set; } = [];
    public int TotalCalories => Meals.Sum(m => m.Calories);
    public decimal TotalProtein => Meals.Sum(m => m.ProteinGrams);
    public decimal TotalCarbs => Meals.Sum(m => m.CarbsGrams);
    public decimal TotalFat => Meals.Sum(m => m.FatGrams);
}

public class UpsertMealRequest
{
    public string Name { get; set; } = string.Empty;
    public TimeOnly? Time { get; set; }
    public string Description { get; set; } = string.Empty;
    public int Calories { get; set; }
    public decimal ProteinGrams { get; set; }
    public decimal CarbsGrams { get; set; }
    public decimal FatGrams { get; set; }
    public int Order { get; set; }
}

public class UpsertNutritionPlanRequest
{
    public int MemberProfileId { get; set; }
    public int? TrainerId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public int? DailyCalories { get; set; }
    public DateOnly StartDate { get; set; }
    public bool IsActive { get; set; } = true;
    public List<UpsertMealRequest> Meals { get; set; } = [];
}

public class UpsertNutritionPlanRequestValidator : AbstractValidator<UpsertNutritionPlanRequest>
{
    public UpsertNutritionPlanRequestValidator()
    {
        RuleFor(x => x.MemberProfileId).GreaterThan(0);
        RuleFor(x => x.Title).NotEmpty().MaximumLength(150);
        RuleFor(x => x.Notes).MaximumLength(2000);
        RuleFor(x => x.DailyCalories).InclusiveBetween(800, 10000).When(x => x.DailyCalories.HasValue);
        RuleFor(x => x.Meals).NotEmpty().WithMessage("Add at least one meal.")
            .Must(m => m.Count <= 12).WithMessage("At most 12 meals per plan.");
        RuleForEach(x => x.Meals).ChildRules(meal =>
        {
            meal.RuleFor(m => m.Name).NotEmpty().MaximumLength(100);
            meal.RuleFor(m => m.Description).NotEmpty().MaximumLength(1000);
            meal.RuleFor(m => m.Calories).InclusiveBetween(0, 5000);
            meal.RuleFor(m => m.ProteinGrams).InclusiveBetween(0, 500);
            meal.RuleFor(m => m.CarbsGrams).InclusiveBetween(0, 1000);
            meal.RuleFor(m => m.FatGrams).InclusiveBetween(0, 500);
        });
    }
}

// ================================================================== Mapping

public class PlanMappingProfile : Profile
{
    public PlanMappingProfile()
    {
        CreateMap<WorkoutExercise, WorkoutExerciseDto>()
            .ForMember(d => d.ExerciseName, o => o.MapFrom(s => s.Exercise.Name))
            .ForMember(d => d.MuscleGroup, o => o.MapFrom(s => s.Exercise.MuscleGroup))
            .ForMember(d => d.ImageUrl, o => o.MapFrom(s => s.Exercise.ImageUrl))
            .ForMember(d => d.VideoUrl, o => o.MapFrom(s => s.Exercise.VideoUrl));

        CreateMap<WorkoutDay, WorkoutDayDto>()
            .ForMember(d => d.Exercises, o => o.MapFrom(s => s.Exercises.OrderBy(e => e.Order)));

        CreateMap<WorkoutPlan, WorkoutPlanSummaryDto>()
            .ForMember(d => d.MemberName, o => o.MapFrom(s => s.MemberProfile.User.FirstName + " " + s.MemberProfile.User.LastName))
            .ForMember(d => d.TrainerName, o => o.MapFrom(s => s.Trainer.User.FirstName + " " + s.Trainer.User.LastName))
            .ForMember(d => d.TrainingDays, o => o.MapFrom(s => s.Days.Count(d => !d.IsRestDay)));

        CreateMap<WorkoutPlan, WorkoutPlanDto>()
            .IncludeBase<WorkoutPlan, WorkoutPlanSummaryDto>()
            .ForMember(d => d.Days, o => o.MapFrom(s => s.Days.OrderBy(d => d.DayOfWeek)));

        CreateMap<UpsertWorkoutExerciseRequest, WorkoutExercise>();
        CreateMap<UpsertWorkoutDayRequest, WorkoutDay>();

        CreateMap<Meal, MealDto>();

        CreateMap<NutritionPlan, NutritionPlanSummaryDto>()
            .ForMember(d => d.MemberName, o => o.MapFrom(s => s.MemberProfile.User.FirstName + " " + s.MemberProfile.User.LastName))
            .ForMember(d => d.TrainerName, o => o.MapFrom(s => s.Trainer.User.FirstName + " " + s.Trainer.User.LastName))
            .ForMember(d => d.MealsCount, o => o.MapFrom(s => s.Meals.Count));

        CreateMap<NutritionPlan, NutritionPlanDto>()
            .IncludeBase<NutritionPlan, NutritionPlanSummaryDto>()
            .ForMember(d => d.Meals, o => o.MapFrom(s => s.Meals.OrderBy(m => m.Order)));

        CreateMap<UpsertMealRequest, Meal>();
    }
}
