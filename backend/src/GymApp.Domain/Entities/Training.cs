using GymApp.Domain.Common;
using GymApp.Domain.Enums;

namespace GymApp.Domain.Entities;

public class TrainingProgram : BaseEntity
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

public class Exercise : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public MuscleGroup MuscleGroup { get; set; }
    public string? Description { get; set; }
    public string? Equipment { get; set; }
    public string? ImageUrl { get; set; }
    public string? VideoUrl { get; set; }
}

public class WorkoutPlan : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly? EndDate { get; set; }
    public bool IsActive { get; set; } = true;

    public int MemberProfileId { get; set; }
    public MemberProfile MemberProfile { get; set; } = null!;

    public int TrainerId { get; set; }
    public Trainer Trainer { get; set; } = null!;

    public ICollection<WorkoutDay> Days { get; set; } = new List<WorkoutDay>();
}

public class WorkoutDay : BaseEntity
{
    public int WorkoutPlanId { get; set; }
    public WorkoutPlan WorkoutPlan { get; set; } = null!;

    public DayOfWeek DayOfWeek { get; set; }
    public string Title { get; set; } = string.Empty; // e.g. "Chest & Triceps"
    public bool IsRestDay { get; set; }

    public ICollection<WorkoutExercise> Exercises { get; set; } = new List<WorkoutExercise>();
}

public class WorkoutExercise : BaseEntity
{
    public int WorkoutDayId { get; set; }
    public WorkoutDay WorkoutDay { get; set; } = null!;

    public int ExerciseId { get; set; }
    public Exercise Exercise { get; set; } = null!;

    public int Sets { get; set; }
    public string Reps { get; set; } = string.Empty; // e.g. "8-12"
    public int RestSeconds { get; set; }
    public string? Notes { get; set; }
    public int Order { get; set; }
}

public class NutritionPlan : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public int? DailyCalories { get; set; }
    public DateOnly StartDate { get; set; }
    public bool IsActive { get; set; } = true;

    public int MemberProfileId { get; set; }
    public MemberProfile MemberProfile { get; set; } = null!;

    public int TrainerId { get; set; }
    public Trainer Trainer { get; set; } = null!;

    public ICollection<Meal> Meals { get; set; } = new List<Meal>();
}

public class Meal : BaseEntity
{
    public int NutritionPlanId { get; set; }
    public NutritionPlan NutritionPlan { get; set; } = null!;

    public string Name { get; set; } = string.Empty; // e.g. "Breakfast"
    public TimeOnly? Time { get; set; }
    public string Description { get; set; } = string.Empty;
    public int Calories { get; set; }
    public decimal ProteinGrams { get; set; }
    public decimal CarbsGrams { get; set; }
    public decimal FatGrams { get; set; }
    public int Order { get; set; }
}

public class GymClass : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DayOfWeek DayOfWeek { get; set; }
    public TimeOnly StartTime { get; set; }
    public int DurationMinutes { get; set; }
    public int Capacity { get; set; }
    public string? Location { get; set; }
    public bool IsActive { get; set; } = true;

    public int TrainerId { get; set; }
    public Trainer Trainer { get; set; } = null!;

    public ICollection<ClassBooking> Bookings { get; set; } = new List<ClassBooking>();
}

public class ClassBooking : BaseEntity
{
    public int MemberProfileId { get; set; }
    public MemberProfile MemberProfile { get; set; } = null!;

    public int GymClassId { get; set; }
    public GymClass GymClass { get; set; } = null!;

    public DateOnly ClassDate { get; set; }
    public BookingStatus Status { get; set; } = BookingStatus.Booked;
}
