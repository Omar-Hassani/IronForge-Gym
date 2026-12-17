using GymApp.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GymApp.Infrastructure.Persistence.Configurations;

// NOTE: SQL Server forbids multiple cascade paths to the same table. Users cascade to both
// MemberProfile and Trainer, so FKs from Trainer to member-owned data use Restrict / ClientSetNull.

public class ApplicationUserConfiguration : IEntityTypeConfiguration<ApplicationUser>
{
    public void Configure(EntityTypeBuilder<ApplicationUser> b)
    {
        b.Property(x => x.FirstName).HasMaxLength(50).IsRequired();
        b.Property(x => x.LastName).HasMaxLength(50).IsRequired();
        b.Property(x => x.ProfileImageUrl).HasMaxLength(500);
    }
}

public class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
{
    public void Configure(EntityTypeBuilder<RefreshToken> b)
    {
        b.Property(x => x.Token).HasMaxLength(200).IsRequired();
        b.HasIndex(x => x.Token).IsUnique();
        b.Property(x => x.ReplacedByToken).HasMaxLength(200);
        b.Property(x => x.CreatedByIp).HasMaxLength(64);
        b.HasOne(x => x.User).WithMany(u => u.RefreshTokens).HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class MemberProfileConfiguration : IEntityTypeConfiguration<MemberProfile>
{
    public void Configure(EntityTypeBuilder<MemberProfile> b)
    {
        b.HasIndex(x => x.UserId).IsUnique();
        b.HasOne(x => x.User).WithOne(u => u.MemberProfile)
            .HasForeignKey<MemberProfile>(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.AssignedTrainer).WithMany(t => t.AssignedMembers)
            .HasForeignKey(x => x.AssignedTrainerId).OnDelete(DeleteBehavior.ClientSetNull);
        b.Property(x => x.HeightCm).HasPrecision(5, 2);
        b.Property(x => x.WeightKg).HasPrecision(5, 2);
    }
}

public class TrainerConfiguration : IEntityTypeConfiguration<Trainer>
{
    public void Configure(EntityTypeBuilder<Trainer> b)
    {
        b.HasIndex(x => x.UserId).IsUnique();
        b.HasOne(x => x.User).WithOne(u => u.Trainer)
            .HasForeignKey<Trainer>(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        b.Property(x => x.Bio).HasMaxLength(2000);
        b.Property(x => x.Specialty).HasMaxLength(100).IsRequired();
        b.Property(x => x.PhotoUrl).HasMaxLength(500);
        b.Property(x => x.InstagramUrl).HasMaxLength(300);
        b.Property(x => x.FacebookUrl).HasMaxLength(300);
        b.Property(x => x.TwitterUrl).HasMaxLength(300);
        b.Property(x => x.YoutubeUrl).HasMaxLength(300);
    }
}

public class ProgressEntryConfiguration : IEntityTypeConfiguration<ProgressEntry>
{
    public void Configure(EntityTypeBuilder<ProgressEntry> b)
    {
        b.HasOne(x => x.MemberProfile).WithMany(m => m.ProgressEntries)
            .HasForeignKey(x => x.MemberProfileId).OnDelete(DeleteBehavior.Cascade);
        b.HasIndex(x => new { x.MemberProfileId, x.Date });
        b.Property(x => x.WeightKg).HasPrecision(5, 2);
        b.Property(x => x.BodyFatPercentage).HasPrecision(5, 2);
        b.Property(x => x.ChestCm).HasPrecision(5, 2);
        b.Property(x => x.ArmsCm).HasPrecision(5, 2);
        b.Property(x => x.WaistCm).HasPrecision(5, 2);
        b.Property(x => x.ThighsCm).HasPrecision(5, 2);
        b.Property(x => x.PhotoUrl).HasMaxLength(500);
        b.Property(x => x.Notes).HasMaxLength(1000);
    }
}

public class MembershipPlanConfiguration : IEntityTypeConfiguration<MembershipPlan>
{
    public void Configure(EntityTypeBuilder<MembershipPlan> b)
    {
        b.Property(x => x.Name).HasMaxLength(100).IsRequired();
        b.Property(x => x.Description).HasMaxLength(1000);
        b.Property(x => x.Price).HasPrecision(18, 2);
        b.PrimitiveCollection(x => x.Features); // stored as JSON array
    }
}

public class SubscriptionConfiguration : IEntityTypeConfiguration<Subscription>
{
    public void Configure(EntityTypeBuilder<Subscription> b)
    {
        b.HasOne(x => x.MemberProfile).WithMany(m => m.Subscriptions)
            .HasForeignKey(x => x.MemberProfileId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.MembershipPlan).WithMany(p => p.Subscriptions)
            .HasForeignKey(x => x.MembershipPlanId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => new { x.Status, x.EndDate });
        b.Property(x => x.Notes).HasMaxLength(1000);
    }
}

public class PaymentConfiguration : IEntityTypeConfiguration<Payment>
{
    public void Configure(EntityTypeBuilder<Payment> b)
    {
        b.HasOne(x => x.Subscription).WithMany(s => s.Payments)
            .HasForeignKey(x => x.SubscriptionId).OnDelete(DeleteBehavior.Cascade);
        b.Property(x => x.Amount).HasPrecision(18, 2);
        b.Property(x => x.TransactionReference).HasMaxLength(100);
        b.Property(x => x.Notes).HasMaxLength(500);
        b.HasIndex(x => x.PaymentDate);
    }
}

public class TrainingProgramConfiguration : IEntityTypeConfiguration<TrainingProgram>
{
    public void Configure(EntityTypeBuilder<TrainingProgram> b)
    {
        b.Property(x => x.Name).HasMaxLength(150).IsRequired();
        b.Property(x => x.Description).HasMaxLength(4000);
        b.Property(x => x.ImageUrl).HasMaxLength(500);
    }
}

public class ExerciseConfiguration : IEntityTypeConfiguration<Exercise>
{
    public void Configure(EntityTypeBuilder<Exercise> b)
    {
        b.Property(x => x.Name).HasMaxLength(150).IsRequired();
        b.Property(x => x.Description).HasMaxLength(2000);
        b.Property(x => x.Equipment).HasMaxLength(100);
        b.Property(x => x.ImageUrl).HasMaxLength(500);
        b.Property(x => x.VideoUrl).HasMaxLength(500);
        b.HasIndex(x => x.MuscleGroup);
    }
}

public class WorkoutPlanConfiguration : IEntityTypeConfiguration<WorkoutPlan>
{
    public void Configure(EntityTypeBuilder<WorkoutPlan> b)
    {
        b.Property(x => x.Title).HasMaxLength(150).IsRequired();
        b.Property(x => x.Notes).HasMaxLength(2000);
        b.HasOne(x => x.MemberProfile).WithMany(m => m.WorkoutPlans)
            .HasForeignKey(x => x.MemberProfileId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.Trainer).WithMany(t => t.WorkoutPlans)
            .HasForeignKey(x => x.TrainerId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class WorkoutDayConfiguration : IEntityTypeConfiguration<WorkoutDay>
{
    public void Configure(EntityTypeBuilder<WorkoutDay> b)
    {
        b.Property(x => x.Title).HasMaxLength(100);
        b.HasOne(x => x.WorkoutPlan).WithMany(p => p.Days)
            .HasForeignKey(x => x.WorkoutPlanId).OnDelete(DeleteBehavior.Cascade);
    }
}

public class WorkoutExerciseConfiguration : IEntityTypeConfiguration<WorkoutExercise>
{
    public void Configure(EntityTypeBuilder<WorkoutExercise> b)
    {
        b.Property(x => x.Reps).HasMaxLength(20).IsRequired();
        b.Property(x => x.Notes).HasMaxLength(500);
        b.HasOne(x => x.WorkoutDay).WithMany(d => d.Exercises)
            .HasForeignKey(x => x.WorkoutDayId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.Exercise).WithMany()
            .HasForeignKey(x => x.ExerciseId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class NutritionPlanConfiguration : IEntityTypeConfiguration<NutritionPlan>
{
    public void Configure(EntityTypeBuilder<NutritionPlan> b)
    {
        b.Property(x => x.Title).HasMaxLength(150).IsRequired();
        b.Property(x => x.Notes).HasMaxLength(2000);
        b.HasOne(x => x.MemberProfile).WithMany(m => m.NutritionPlans)
            .HasForeignKey(x => x.MemberProfileId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.Trainer).WithMany(t => t.NutritionPlans)
            .HasForeignKey(x => x.TrainerId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class MealConfiguration : IEntityTypeConfiguration<Meal>
{
    public void Configure(EntityTypeBuilder<Meal> b)
    {
        b.Property(x => x.Name).HasMaxLength(100).IsRequired();
        b.Property(x => x.Description).HasMaxLength(1000);
        b.Property(x => x.ProteinGrams).HasPrecision(6, 2);
        b.Property(x => x.CarbsGrams).HasPrecision(6, 2);
        b.Property(x => x.FatGrams).HasPrecision(6, 2);
        b.HasOne(x => x.NutritionPlan).WithMany(p => p.Meals)
            .HasForeignKey(x => x.NutritionPlanId).OnDelete(DeleteBehavior.Cascade);
    }
}

public class GymClassConfiguration : IEntityTypeConfiguration<GymClass>
{
    public void Configure(EntityTypeBuilder<GymClass> b)
    {
        b.Property(x => x.Title).HasMaxLength(100).IsRequired();
        b.Property(x => x.Description).HasMaxLength(1000);
        b.Property(x => x.Location).HasMaxLength(100);
        b.HasOne(x => x.Trainer).WithMany(t => t.Classes)
            .HasForeignKey(x => x.TrainerId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class ClassBookingConfiguration : IEntityTypeConfiguration<ClassBooking>
{
    public void Configure(EntityTypeBuilder<ClassBooking> b)
    {
        b.HasOne(x => x.MemberProfile).WithMany(m => m.ClassBookings)
            .HasForeignKey(x => x.MemberProfileId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.GymClass).WithMany(c => c.Bookings)
            .HasForeignKey(x => x.GymClassId).OnDelete(DeleteBehavior.Cascade);
        // One booking row per member/class/date; a cancelled booking is re-activated on re-booking.
        b.HasIndex(x => new { x.MemberProfileId, x.GymClassId, x.ClassDate }).IsUnique();
        b.HasIndex(x => new { x.GymClassId, x.ClassDate, x.Status });
    }
}

public class TransformationConfiguration : IEntityTypeConfiguration<Transformation>
{
    public void Configure(EntityTypeBuilder<Transformation> b)
    {
        b.Property(x => x.Title).HasMaxLength(150).IsRequired();
        b.Property(x => x.BeforeImageUrl).HasMaxLength(500).IsRequired();
        b.Property(x => x.AfterImageUrl).HasMaxLength(500).IsRequired();
        b.Property(x => x.Description).HasMaxLength(2000);
    }
}

public class BlogPostConfiguration : IEntityTypeConfiguration<BlogPost>
{
    public void Configure(EntityTypeBuilder<BlogPost> b)
    {
        b.Property(x => x.Title).HasMaxLength(200).IsRequired();
        b.Property(x => x.Slug).HasMaxLength(220).IsRequired();
        b.HasIndex(x => x.Slug).IsUnique();
        b.Property(x => x.Summary).HasMaxLength(500);
        b.Property(x => x.CoverImageUrl).HasMaxLength(500);
        b.HasIndex(x => new { x.IsPublished, x.PublishedDate });
        b.HasOne(x => x.Author).WithMany()
            .HasForeignKey(x => x.AuthorId).OnDelete(DeleteBehavior.SetNull);
    }
}

public class ContactMessageConfiguration : IEntityTypeConfiguration<ContactMessage>
{
    public void Configure(EntityTypeBuilder<ContactMessage> b)
    {
        b.Property(x => x.Name).HasMaxLength(100).IsRequired();
        b.Property(x => x.Email).HasMaxLength(256).IsRequired();
        b.Property(x => x.Phone).HasMaxLength(20);
        b.Property(x => x.Subject).HasMaxLength(200);
        b.Property(x => x.Message).HasMaxLength(4000).IsRequired();
    }
}

public class TestimonialConfiguration : IEntityTypeConfiguration<Testimonial>
{
    public void Configure(EntityTypeBuilder<Testimonial> b)
    {
        b.Property(x => x.Name).HasMaxLength(100).IsRequired();
        b.Property(x => x.Role).HasMaxLength(100);
        b.Property(x => x.Content).HasMaxLength(1000).IsRequired();
        b.Property(x => x.ImageUrl).HasMaxLength(500);
    }
}
