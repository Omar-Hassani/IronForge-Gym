using System.Linq.Expressions;
using GymApp.Application.Common.Interfaces;
using GymApp.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace GymApp.Infrastructure.Persistence;

public class GenericRepository<T>(ApplicationDbContext context) : IGenericRepository<T> where T : class
{
    private readonly DbSet<T> _set = context.Set<T>();

    public IQueryable<T> Query() => _set;
    public IQueryable<T> QueryNoTracking() => _set.AsNoTracking();

    public async Task<T?> GetByIdAsync(int id, CancellationToken ct = default) =>
        await _set.FindAsync([id], ct);

    public Task<T?> FirstOrDefaultAsync(Expression<Func<T, bool>> predicate, CancellationToken ct = default) =>
        _set.FirstOrDefaultAsync(predicate, ct);

    public Task<bool> AnyAsync(Expression<Func<T, bool>> predicate, CancellationToken ct = default) =>
        _set.AnyAsync(predicate, ct);

    public Task<int> CountAsync(Expression<Func<T, bool>>? predicate = null, CancellationToken ct = default) =>
        predicate == null ? _set.CountAsync(ct) : _set.CountAsync(predicate, ct);

    public async Task AddAsync(T entity, CancellationToken ct = default) => await _set.AddAsync(entity, ct);

    public Task AddRangeAsync(IEnumerable<T> entities, CancellationToken ct = default) => _set.AddRangeAsync(entities, ct);

    public void Update(T entity) => _set.Update(entity);
    public void Remove(T entity) => _set.Remove(entity);
    public void RemoveRange(IEnumerable<T> entities) => _set.RemoveRange(entities);
}

public class UnitOfWork(ApplicationDbContext context) : IUnitOfWork
{
    private readonly Dictionary<Type, object> _repositories = new();

    public IGenericRepository<T> Repository<T>() where T : class
    {
        if (!_repositories.TryGetValue(typeof(T), out var repo))
        {
            repo = new GenericRepository<T>(context);
            _repositories[typeof(T)] = repo;
        }
        return (IGenericRepository<T>)repo;
    }

    public IGenericRepository<MemberProfile> Members => Repository<MemberProfile>();
    public IGenericRepository<Trainer> Trainers => Repository<Trainer>();
    public IGenericRepository<MembershipPlan> Plans => Repository<MembershipPlan>();
    public IGenericRepository<Subscription> Subscriptions => Repository<Subscription>();
    public IGenericRepository<Payment> Payments => Repository<Payment>();
    public IGenericRepository<TrainingProgram> Programs => Repository<TrainingProgram>();
    public IGenericRepository<Exercise> Exercises => Repository<Exercise>();
    public IGenericRepository<WorkoutPlan> WorkoutPlans => Repository<WorkoutPlan>();
    public IGenericRepository<WorkoutDay> WorkoutDays => Repository<WorkoutDay>();
    public IGenericRepository<WorkoutExercise> WorkoutExercises => Repository<WorkoutExercise>();
    public IGenericRepository<NutritionPlan> NutritionPlans => Repository<NutritionPlan>();
    public IGenericRepository<Meal> Meals => Repository<Meal>();
    public IGenericRepository<GymClass> Classes => Repository<GymClass>();
    public IGenericRepository<ClassBooking> ClassBookings => Repository<ClassBooking>();
    public IGenericRepository<ProgressEntry> ProgressEntries => Repository<ProgressEntry>();
    public IGenericRepository<Transformation> Transformations => Repository<Transformation>();
    public IGenericRepository<BlogPost> BlogPosts => Repository<BlogPost>();
    public IGenericRepository<ContactMessage> ContactMessages => Repository<ContactMessage>();
    public IGenericRepository<Testimonial> Testimonials => Repository<Testimonial>();
    public IGenericRepository<RefreshToken> RefreshTokens => Repository<RefreshToken>();

    public Task<int> SaveChangesAsync(CancellationToken ct = default) => context.SaveChangesAsync(ct);

    public Task ExecuteInTransactionAsync(Func<CancellationToken, Task> action, CancellationToken ct = default) =>
        ExecuteInTransactionAsync(action, System.Data.IsolationLevel.ReadCommitted, ct);

    public Task ExecuteInTransactionAsync(Func<CancellationToken, Task> action, System.Data.IsolationLevel isolationLevel, CancellationToken ct = default)
    {
        var strategy = context.Database.CreateExecutionStrategy();
        return strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await context.Database.BeginTransactionAsync(isolationLevel, ct);
            try
            {
                await action(ct);
                await transaction.CommitAsync(ct);
            }
            catch
            {
                await transaction.RollbackAsync(CancellationToken.None);
                context.ChangeTracker.Clear();
                throw;
            }
        });
    }

    public void Dispose() => GC.SuppressFinalize(this);
}
