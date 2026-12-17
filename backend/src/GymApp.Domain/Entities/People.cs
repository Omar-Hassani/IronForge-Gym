using GymApp.Domain.Common;
using GymApp.Domain.Enums;

namespace GymApp.Domain.Entities;

public class MemberProfile : BaseEntity
{
    public string UserId { get; set; } = string.Empty;
    public ApplicationUser User { get; set; } = null!;

    public decimal? HeightCm { get; set; }
    public decimal? WeightKg { get; set; }
    public FitnessGoal? Goal { get; set; }
    public Gender? Gender { get; set; }
    public DateOnly? DateOfBirth { get; set; }

    public int? AssignedTrainerId { get; set; }
    public Trainer? AssignedTrainer { get; set; }

    public ICollection<Subscription> Subscriptions { get; set; } = new List<Subscription>();
    public ICollection<WorkoutPlan> WorkoutPlans { get; set; } = new List<WorkoutPlan>();
    public ICollection<NutritionPlan> NutritionPlans { get; set; } = new List<NutritionPlan>();
    public ICollection<ClassBooking> ClassBookings { get; set; } = new List<ClassBooking>();
    public ICollection<ProgressEntry> ProgressEntries { get; set; } = new List<ProgressEntry>();
}

public class Trainer : BaseEntity
{
    public string UserId { get; set; } = string.Empty;
    public ApplicationUser User { get; set; } = null!;

    public string Bio { get; set; } = string.Empty;
    public string Specialty { get; set; } = string.Empty;
    public int YearsOfExperience { get; set; }
    public string? PhotoUrl { get; set; }
    public string? InstagramUrl { get; set; }
    public string? FacebookUrl { get; set; }
    public string? TwitterUrl { get; set; }
    public string? YoutubeUrl { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<MemberProfile> AssignedMembers { get; set; } = new List<MemberProfile>();
    public ICollection<GymClass> Classes { get; set; } = new List<GymClass>();
    public ICollection<WorkoutPlan> WorkoutPlans { get; set; } = new List<WorkoutPlan>();
    public ICollection<NutritionPlan> NutritionPlans { get; set; } = new List<NutritionPlan>();
}

public class ProgressEntry : BaseEntity
{
    public int MemberProfileId { get; set; }
    public MemberProfile MemberProfile { get; set; } = null!;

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
