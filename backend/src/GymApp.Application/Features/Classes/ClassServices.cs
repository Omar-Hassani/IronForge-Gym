using System.Data;
using System.Linq.Expressions;
using AutoMapper;
using AutoMapper.QueryableExtensions;
using GymApp.Application.Common;
using GymApp.Application.Common.Exceptions;
using GymApp.Application.Common.Interfaces;
using GymApp.Application.Common.Models;
using GymApp.Application.Common.Services;
using GymApp.Domain.Entities;
using GymApp.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace GymApp.Application.Features.Classes;

// ================================================================== Classes & schedule

public interface IGymClassService
{
    Task<List<ScheduleItemDto>> GetWeeklyScheduleAsync(DateOnly? from, CancellationToken ct = default);
    Task<PagedResult<GymClassDto>> GetAllAsync(GymClassQuery query, CancellationToken ct = default);
    Task<GymClassDto> GetByIdAsync(int id, CancellationToken ct = default);
    Task<GymClassDto> CreateAsync(UpsertGymClassRequest request, CancellationToken ct = default);
    Task<GymClassDto> UpdateAsync(int id, UpsertGymClassRequest request, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
    Task<ClassRosterDto> GetRosterAsync(int classId, DateOnly date, CancellationToken ct = default);
    Task<List<ScheduleItemDto>> GetMyTrainerScheduleAsync(DateOnly? from, CancellationToken ct = default);
}

public class GymClassService(IUnitOfWork uow, IMapper mapper, IDateTimeProvider clock, ICurrentProfileService profile)
    : IGymClassService
{
    private static readonly Dictionary<string, Expression<Func<GymClass, object>>> SortMap = new()
    {
        ["title"] = c => c.Title,
        ["day"] = c => c.DayOfWeek,
        ["starttime"] = c => c.StartTime,
        ["capacity"] = c => c.Capacity,
        ["trainer"] = c => c.Trainer.User.FirstName,
    };

    public Task<List<ScheduleItemDto>> GetWeeklyScheduleAsync(DateOnly? from, CancellationToken ct = default) =>
        BuildScheduleAsync(from, trainerId: null, ct);

    public async Task<List<ScheduleItemDto>> GetMyTrainerScheduleAsync(DateOnly? from, CancellationToken ct = default) =>
        await BuildScheduleAsync(from, await profile.GetTrainerIdAsync(ct), ct);

    /// <summary>One occurrence of every active class within the 7 days starting at <paramref name="from"/>.</summary>
    private async Task<List<ScheduleItemDto>> BuildScheduleAsync(DateOnly? from, int? trainerId, CancellationToken ct)
    {
        var start = from ?? clock.Today;
        var end = start.AddDays(6);
        var now = clock.Now;

        var query = uow.Classes.QueryNoTracking().Where(c => c.IsActive && c.Trainer.IsActive);
        if (trainerId.HasValue) query = query.Where(c => c.TrainerId == trainerId);

        var items = await query.ProjectTo<ScheduleItemDto>(mapper.ConfigurationProvider).ToListAsync(ct);
        foreach (var item in items)
        {
            var diff = ((int)item.DayOfWeek - (int)start.DayOfWeek + 7) % 7;
            item.Date = start.AddDays(diff);
            item.HasStarted = item.Date.ToDateTime(item.StartTime) <= now;
        }

        var classIds = items.Select(i => i.Id).ToList();
        var counts = await uow.ClassBookings.QueryNoTracking()
            .Where(b => classIds.Contains(b.GymClassId) && b.ClassDate >= start && b.ClassDate <= end && b.Status != BookingStatus.Cancelled)
            .GroupBy(b => new { b.GymClassId, b.ClassDate })
            .Select(g => new { g.Key.GymClassId, g.Key.ClassDate, Count = g.Count() })
            .ToListAsync(ct);

        foreach (var c in counts)
        {
            var item = items.FirstOrDefault(i => i.Id == c.GymClassId && i.Date == c.ClassDate);
            if (item != null) item.BookedCount = c.Count;
        }

        if (profile.IsMember)
        {
            var memberId = await profile.GetMemberProfileIdAsync(ct);
            var mine = await uow.ClassBookings.QueryNoTracking()
                .Where(b => b.MemberProfileId == memberId && b.ClassDate >= start && b.ClassDate <= end && b.Status == BookingStatus.Booked)
                .Select(b => new { b.Id, b.GymClassId, b.ClassDate })
                .ToListAsync(ct);
            foreach (var b in mine)
            {
                var item = items.FirstOrDefault(i => i.Id == b.GymClassId && i.Date == b.ClassDate);
                if (item == null) continue;
                item.IsBookedByMe = true;
                item.MyBookingId = b.Id;
            }
        }

        return items.OrderBy(i => i.Date).ThenBy(i => i.StartTime).ToList();
    }

    public Task<PagedResult<GymClassDto>> GetAllAsync(GymClassQuery q, CancellationToken ct = default)
    {
        var query = uow.Classes.QueryNoTracking();
        if (q.DayOfWeek.HasValue) query = query.Where(c => c.DayOfWeek == q.DayOfWeek);
        if (q.TrainerId.HasValue) query = query.Where(c => c.TrainerId == q.TrainerId);
        if (q.IsActive.HasValue) query = query.Where(c => c.IsActive == q.IsActive);
        if (!string.IsNullOrWhiteSpace(q.Search))
            query = query.Where(c => c.Title.Contains(q.Search) || (c.Location != null && c.Location.Contains(q.Search)));

        IQueryable<GymClass> sorted = string.IsNullOrWhiteSpace(q.SortBy)
            ? query.OrderBy(c => c.DayOfWeek).ThenBy(c => c.StartTime)
            : query.ApplySort(q, SortMap, c => c.DayOfWeek);

        return sorted.ProjectTo<GymClassDto>(mapper.ConfigurationProvider).ToPagedResultAsync(q, ct);
    }

    public async Task<GymClassDto> GetByIdAsync(int id, CancellationToken ct = default) =>
        await uow.Classes.QueryNoTracking().Where(c => c.Id == id)
            .ProjectTo<GymClassDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Class", id);

    public async Task<GymClassDto> CreateAsync(UpsertGymClassRequest request, CancellationToken ct = default)
    {
        await ValidateTrainerScheduleAsync(request, null, ct);
        var entity = mapper.Map<GymClass>(request);
        entity.Title = entity.Title.Trim();
        await uow.Classes.AddAsync(entity, ct);
        await uow.SaveChangesAsync(ct);
        return await GetByIdAsync(entity.Id, ct);
    }

    public async Task<GymClassDto> UpdateAsync(int id, UpsertGymClassRequest request, CancellationToken ct = default)
    {
        var entity = await uow.Classes.GetByIdAsync(id, ct) ?? throw new NotFoundException("Class", id);
        await ValidateTrainerScheduleAsync(request, id, ct);

        if (request.Capacity < entity.Capacity)
        {
            var today = clock.Today;
            var maxBooked = await uow.ClassBookings.QueryNoTracking()
                .Where(b => b.GymClassId == id && b.ClassDate >= today && b.Status == BookingStatus.Booked)
                .GroupBy(b => b.ClassDate).Select(g => g.Count()).DefaultIfEmpty(0).MaxAsync(ct);
            if (request.Capacity < maxBooked)
                throw new ValidationException("capacity", $"Capacity cannot be lower than the {maxBooked} members already booked for an upcoming session.");
        }

        mapper.Map(request, entity);
        entity.Title = entity.Title.Trim();
        await uow.SaveChangesAsync(ct);
        return await GetByIdAsync(id, ct);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var entity = await uow.Classes.GetByIdAsync(id, ct) ?? throw new NotFoundException("Class", id);
        uow.Classes.Remove(entity); // bookings cascade
        await uow.SaveChangesAsync(ct);
    }

    public async Task<ClassRosterDto> GetRosterAsync(int classId, DateOnly date, CancellationToken ct = default)
    {
        var cls = await GetByIdAsync(classId, ct);
        if (!profile.IsAdmin && cls.TrainerId != await profile.GetTrainerIdAsync(ct))
            throw new ForbiddenException("You can only view bookings for your own classes.");
        if (date.DayOfWeek != cls.DayOfWeek)
            throw new ValidationException("date", $"This class runs on {cls.DayOfWeek}s.");

        var bookings = await uow.ClassBookings.QueryNoTracking()
            .Where(b => b.GymClassId == classId && b.ClassDate == date)
            .OrderBy(b => b.Status).ThenBy(b => b.CreatedAt)
            .ProjectTo<ClassBookingDto>(mapper.ConfigurationProvider)
            .ToListAsync(ct);

        return new ClassRosterDto
        {
            Class = cls,
            Date = date,
            BookedCount = bookings.Count(b => b.Status != BookingStatus.Cancelled),
            Bookings = bookings
        };
    }

    private async Task ValidateTrainerScheduleAsync(UpsertGymClassRequest request, int? excludeId, CancellationToken ct)
    {
        if (!await uow.Trainers.AnyAsync(t => t.Id == request.TrainerId && t.IsActive, ct))
            throw new ValidationException("trainerId", "Selected trainer does not exist or is inactive.");

        if (!request.IsActive) return;

        var newStart = request.StartTime;
        var newEnd = request.StartTime.AddMinutes(request.DurationMinutes);
        var sameDay = await uow.Classes.QueryNoTracking()
            .Where(c => c.TrainerId == request.TrainerId && c.DayOfWeek == request.DayOfWeek && c.IsActive && c.Id != excludeId)
            .Select(c => new { c.Title, c.StartTime, c.DurationMinutes })
            .ToListAsync(ct);

        var clash = sameDay.FirstOrDefault(c => c.StartTime < newEnd && newStart < c.StartTime.AddMinutes(c.DurationMinutes));
        if (clash != null)
            throw new ValidationException("startTime", $"The trainer already teaches \"{clash.Title}\" at {clash.StartTime:HH\\:mm} on this day.");
    }
}

// ================================================================== Bookings

public interface IClassBookingService
{
    Task<ClassBookingDto> BookAsync(CreateBookingRequest request, CancellationToken ct = default);
    Task CancelAsync(int bookingId, CancellationToken ct = default);
    Task<PagedResult<ClassBookingDto>> GetMyBookingsAsync(BookingQuery query, CancellationToken ct = default);
    Task<ClassBookingDto> UpdateAttendanceAsync(int bookingId, BookingStatus status, CancellationToken ct = default);
}

public class ClassBookingService(
    IUnitOfWork uow,
    IMapper mapper,
    IDateTimeProvider clock,
    ICurrentProfileService profile,
    IOptions<GymSettings> gymOptions) : IClassBookingService
{
    public async Task<ClassBookingDto> BookAsync(CreateBookingRequest request, CancellationToken ct = default)
    {
        var memberId = await profile.GetMemberProfileIdAsync(ct);
        var today = clock.Today;
        var window = gymOptions.Value.BookingWindowDays;

        var cls = await uow.Classes.QueryNoTracking()
            .Where(c => c.Id == request.GymClassId && c.IsActive)
            .Select(c => new { c.Id, c.DayOfWeek, c.StartTime, c.Capacity, c.Title })
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Class", request.GymClassId);

        if (request.ClassDate.DayOfWeek != cls.DayOfWeek)
            throw new ValidationException("classDate", $"{cls.Title} runs on {cls.DayOfWeek}s only.");
        if (request.ClassDate < today || request.ClassDate.ToDateTime(cls.StartTime) <= clock.Now)
            throw new BadRequestException("This class session has already started.");
        if (request.ClassDate > today.AddDays(window))
            throw new BadRequestException($"Classes can be booked at most {window} days in advance.");

        var hasMembership = await uow.Subscriptions.AnyAsync(s =>
            s.MemberProfileId == memberId && s.Status == SubscriptionStatus.Active &&
            s.StartDate <= request.ClassDate && s.EndDate >= request.ClassDate, ct);
        if (!hasMembership)
            throw new BadRequestException("An active membership covering the class date is required to book classes.");

        var bookingId = 0;

        // Serializable isolation prevents two members from taking the last spot at the same time.
        await uow.ExecuteInTransactionAsync(async token =>
        {
            var existing = await uow.ClassBookings.Query()
                .FirstOrDefaultAsync(b => b.MemberProfileId == memberId && b.GymClassId == cls.Id && b.ClassDate == request.ClassDate, token);
            if (existing is { Status: not BookingStatus.Cancelled })
                throw new ConflictException("You have already booked this class.");

            var booked = await uow.ClassBookings.CountAsync(b =>
                b.GymClassId == cls.Id && b.ClassDate == request.ClassDate && b.Status != BookingStatus.Cancelled, token);
            if (booked >= cls.Capacity)
                throw new ConflictException("Sorry, this class is fully booked.");

            if (existing != null)
            {
                existing.Status = BookingStatus.Booked; // re-activate a previously cancelled booking
                bookingId = existing.Id;
                await uow.SaveChangesAsync(token);
            }
            else
            {
                var booking = new ClassBooking { MemberProfileId = memberId, GymClassId = cls.Id, ClassDate = request.ClassDate };
                await uow.ClassBookings.AddAsync(booking, token);
                await uow.SaveChangesAsync(token);
                bookingId = booking.Id;
            }
        }, IsolationLevel.Serializable, ct);

        return await GetDtoAsync(bookingId, ct);
    }

    public async Task CancelAsync(int bookingId, CancellationToken ct = default)
    {
        var booking = await uow.ClassBookings.Query().Include(b => b.GymClass)
            .FirstOrDefaultAsync(b => b.Id == bookingId, ct) ?? throw new NotFoundException("Booking", bookingId);

        if (!profile.IsAdmin && booking.MemberProfileId != await profile.GetMemberProfileIdAsync(ct))
            throw new ForbiddenException();
        if (booking.Status != BookingStatus.Booked)
            throw new BadRequestException("Only active bookings can be cancelled.");
        if (!profile.IsAdmin && booking.ClassDate.ToDateTime(booking.GymClass.StartTime) <= clock.Now)
            throw new BadRequestException("This class has already started and can no longer be cancelled.");

        booking.Status = BookingStatus.Cancelled;
        await uow.SaveChangesAsync(ct);
    }

    public async Task<PagedResult<ClassBookingDto>> GetMyBookingsAsync(BookingQuery q, CancellationToken ct = default)
    {
        var memberId = await profile.GetMemberProfileIdAsync(ct);
        var today = clock.Today;
        var query = uow.ClassBookings.QueryNoTracking().Where(b => b.MemberProfileId == memberId);

        if (q.Status.HasValue) query = query.Where(b => b.Status == q.Status);
        query = q.Upcoming switch
        {
            true => query.Where(b => b.ClassDate >= today).OrderBy(b => b.ClassDate).ThenBy(b => b.GymClass.StartTime),
            false => query.Where(b => b.ClassDate < today).OrderByDescending(b => b.ClassDate),
            _ => query.OrderByDescending(b => b.ClassDate).ThenBy(b => b.GymClass.StartTime)
        };

        var page = await query.ProjectTo<ClassBookingDto>(mapper.ConfigurationProvider).ToPagedResultAsync(q, ct);
        var now = clock.Now;
        foreach (var b in page.Items)
            b.CanCancel = b.Status == BookingStatus.Booked && b.ClassDate.ToDateTime(b.StartTime) > now;
        return page;
    }

    public async Task<ClassBookingDto> UpdateAttendanceAsync(int bookingId, BookingStatus status, CancellationToken ct = default)
    {
        var booking = await uow.ClassBookings.Query().Include(b => b.GymClass)
            .FirstOrDefaultAsync(b => b.Id == bookingId, ct) ?? throw new NotFoundException("Booking", bookingId);

        if (!profile.IsAdmin && booking.GymClass.TrainerId != await profile.GetTrainerIdAsync(ct))
            throw new ForbiddenException("You can only manage attendance for your own classes.");
        if (booking.Status == BookingStatus.Cancelled)
            throw new BadRequestException("Attendance cannot be recorded for a cancelled booking.");
        if (status != BookingStatus.Booked && booking.ClassDate > clock.Today)
            throw new BadRequestException("Attendance can only be recorded on or after the class date.");

        booking.Status = status;
        await uow.SaveChangesAsync(ct);
        return await GetDtoAsync(bookingId, ct);
    }

    private async Task<ClassBookingDto> GetDtoAsync(int id, CancellationToken ct)
    {
        var dto = await uow.ClassBookings.QueryNoTracking().Where(b => b.Id == id)
            .ProjectTo<ClassBookingDto>(mapper.ConfigurationProvider)
            .FirstAsync(ct);
        dto.CanCancel = dto.Status == BookingStatus.Booked && dto.ClassDate.ToDateTime(dto.StartTime) > clock.Now;
        return dto;
    }
}
