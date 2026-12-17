using System.Linq.Expressions;
using GymApp.Domain.Common;
using GymApp.Domain.Entities;

namespace GymApp.Application.Common.Interfaces;

public interface IGenericRepository<T> where T : class
{
    /// <summary>Tracked query (use for updates).</summary>
    IQueryable<T> Query();

    /// <summary>Untracked query (use for reads).</summary>
    IQueryable<T> QueryNoTracking();

    Task<T?> GetByIdAsync(int id, CancellationToken ct = default);
    Task<T?> FirstOrDefaultAsync(Expression<Func<T, bool>> predicate, CancellationToken ct = default);
    Task<bool> AnyAsync(Expression<Func<T, bool>> predicate, CancellationToken ct = default);
    Task<int> CountAsync(Expression<Func<T, bool>>? predicate = null, CancellationToken ct = default);
    Task AddAsync(T entity, CancellationToken ct = default);
    Task AddRangeAsync(IEnumerable<T> entities, CancellationToken ct = default);
    void Update(T entity);
    void Remove(T entity);
    void RemoveRange(IEnumerable<T> entities);
}

public interface IUnitOfWork : IDisposable
{
    IGenericRepository<MemberProfile> Members { get; }
    IGenericRepository<Trainer> Trainers { get; }
    IGenericRepository<MembershipPlan> Plans { get; }
    IGenericRepository<Subscription> Subscriptions { get; }
    IGenericRepository<Payment> Payments { get; }
    IGenericRepository<TrainingProgram> Programs { get; }
    IGenericRepository<Exercise> Exercises { get; }
    IGenericRepository<WorkoutPlan> WorkoutPlans { get; }
    IGenericRepository<WorkoutDay> WorkoutDays { get; }
    IGenericRepository<WorkoutExercise> WorkoutExercises { get; }
    IGenericRepository<NutritionPlan> NutritionPlans { get; }
    IGenericRepository<Meal> Meals { get; }
    IGenericRepository<GymClass> Classes { get; }
    IGenericRepository<ClassBooking> ClassBookings { get; }
    IGenericRepository<ProgressEntry> ProgressEntries { get; }
    IGenericRepository<Transformation> Transformations { get; }
    IGenericRepository<BlogPost> BlogPosts { get; }
    IGenericRepository<ContactMessage> ContactMessages { get; }
    IGenericRepository<Testimonial> Testimonials { get; }
    IGenericRepository<RefreshToken> RefreshTokens { get; }

    IGenericRepository<T> Repository<T>() where T : class;

    Task<int> SaveChangesAsync(CancellationToken ct = default);

    /// <summary>
    /// Runs <paramref name="action"/> inside a database transaction using the configured execution
    /// strategy (compatible with connection-resiliency retries). Commits on success, rolls back on error.
    /// </summary>
    Task ExecuteInTransactionAsync(Func<CancellationToken, Task> action, CancellationToken ct = default);

    Task ExecuteInTransactionAsync(Func<CancellationToken, Task> action, System.Data.IsolationLevel isolationLevel, CancellationToken ct = default);
}
