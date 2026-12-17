using AutoMapper;
using FluentValidation;
using GymApp.Application.Common.Models;
using GymApp.Domain.Entities;
using GymApp.Domain.Enums;

namespace GymApp.Application.Features.Classes;

public class GymClassDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DayOfWeek DayOfWeek { get; set; }
    public TimeOnly StartTime { get; set; }
    public int DurationMinutes { get; set; }
    public TimeOnly EndTime => StartTime.AddMinutes(DurationMinutes);
    public int Capacity { get; set; }
    public string? Location { get; set; }
    public bool IsActive { get; set; }
    public int TrainerId { get; set; }
    public string TrainerName { get; set; } = string.Empty;
    public string? TrainerPhotoUrl { get; set; }
}

/// <summary>A class occurrence on a concrete date in the weekly schedule.</summary>
public class ScheduleItemDto : GymClassDto
{
    public DateOnly Date { get; set; }
    public int BookedCount { get; set; }
    public int AvailableSpots => Math.Max(0, Capacity - BookedCount);
    public bool IsFull => BookedCount >= Capacity;
    public bool HasStarted { get; set; }
    public bool IsBookedByMe { get; set; }
    public int? MyBookingId { get; set; }
}

public class GymClassQuery : QueryParameters
{
    public DayOfWeek? DayOfWeek { get; set; }
    public int? TrainerId { get; set; }
    public bool? IsActive { get; set; }
}

public class UpsertGymClassRequest
{
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DayOfWeek DayOfWeek { get; set; }
    public TimeOnly StartTime { get; set; }
    public int DurationMinutes { get; set; }
    public int Capacity { get; set; }
    public string? Location { get; set; }
    public int TrainerId { get; set; }
    public bool IsActive { get; set; } = true;
}

public class UpsertGymClassRequestValidator : AbstractValidator<UpsertGymClassRequest>
{
    public UpsertGymClassRequestValidator()
    {
        RuleFor(x => x.Title).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Description).MaximumLength(1000);
        RuleFor(x => x.DayOfWeek).IsInEnum();
        RuleFor(x => x.DurationMinutes).InclusiveBetween(15, 240);
        RuleFor(x => x).Must(x => x.StartTime.AddMinutes(x.DurationMinutes) > x.StartTime)
            .WithName("durationMinutes").WithMessage("The class must end before midnight.");
        RuleFor(x => x.Capacity).InclusiveBetween(1, 500);
        RuleFor(x => x.Location).MaximumLength(100);
        RuleFor(x => x.TrainerId).GreaterThan(0);
    }
}

// ------------------------------------------------------------------ Bookings

public class ClassBookingDto
{
    public int Id { get; set; }
    public int GymClassId { get; set; }
    public string ClassTitle { get; set; } = string.Empty;
    public DateOnly ClassDate { get; set; }
    public TimeOnly StartTime { get; set; }
    public int DurationMinutes { get; set; }
    public string? Location { get; set; }
    public string TrainerName { get; set; } = string.Empty;
    public BookingStatus Status { get; set; }
    public int MemberProfileId { get; set; }
    public string MemberName { get; set; } = string.Empty;
    public string? MemberPhone { get; set; }
    public DateTime CreatedAt { get; set; }

    /// <summary>True when the member can still cancel (class has not started yet).</summary>
    public bool CanCancel { get; set; }
}

public class ClassRosterDto
{
    public GymClassDto Class { get; set; } = new();
    public DateOnly Date { get; set; }
    public int BookedCount { get; set; }
    public List<ClassBookingDto> Bookings { get; set; } = [];
}

public class BookingQuery : QueryParameters
{
    /// <summary>true: upcoming only, false: past only, null: all.</summary>
    public bool? Upcoming { get; set; }
    public BookingStatus? Status { get; set; }
}

public class CreateBookingRequest
{
    public int GymClassId { get; set; }
    public DateOnly ClassDate { get; set; }
}

public record UpdateAttendanceRequest(BookingStatus Status);

public class CreateBookingRequestValidator : AbstractValidator<CreateBookingRequest>
{
    public CreateBookingRequestValidator()
    {
        RuleFor(x => x.GymClassId).GreaterThan(0);
        RuleFor(x => x.ClassDate).NotEmpty();
    }
}

public class UpdateAttendanceRequestValidator : AbstractValidator<UpdateAttendanceRequest>
{
    public UpdateAttendanceRequestValidator() =>
        RuleFor(x => x.Status).Must(s => s is BookingStatus.Attended or BookingStatus.NoShow or BookingStatus.Booked)
            .WithMessage("Status must be Booked, Attended or NoShow.");
}

// ------------------------------------------------------------------ Mapping

public class ClassMappingProfile : Profile
{
    public ClassMappingProfile()
    {
        CreateMap<GymClass, GymClassDto>()
            .ForMember(d => d.TrainerName, o => o.MapFrom(s => s.Trainer.User.FirstName + " " + s.Trainer.User.LastName))
            .ForMember(d => d.TrainerPhotoUrl, o => o.MapFrom(s => s.Trainer.PhotoUrl));

        CreateMap<GymClass, ScheduleItemDto>()
            .IncludeBase<GymClass, GymClassDto>()
            .ForMember(d => d.Date, o => o.Ignore())
            .ForMember(d => d.BookedCount, o => o.Ignore())
            .ForMember(d => d.HasStarted, o => o.Ignore())
            .ForMember(d => d.IsBookedByMe, o => o.Ignore())
            .ForMember(d => d.MyBookingId, o => o.Ignore());

        CreateMap<UpsertGymClassRequest, GymClass>();

        CreateMap<ClassBooking, ClassBookingDto>()
            .ForMember(d => d.ClassTitle, o => o.MapFrom(s => s.GymClass.Title))
            .ForMember(d => d.StartTime, o => o.MapFrom(s => s.GymClass.StartTime))
            .ForMember(d => d.DurationMinutes, o => o.MapFrom(s => s.GymClass.DurationMinutes))
            .ForMember(d => d.Location, o => o.MapFrom(s => s.GymClass.Location))
            .ForMember(d => d.TrainerName, o => o.MapFrom(s => s.GymClass.Trainer.User.FirstName + " " + s.GymClass.Trainer.User.LastName))
            .ForMember(d => d.MemberName, o => o.MapFrom(s => s.MemberProfile.User.FirstName + " " + s.MemberProfile.User.LastName))
            .ForMember(d => d.MemberPhone, o => o.MapFrom(s => s.MemberProfile.User.PhoneNumber))
            .ForMember(d => d.CanCancel, o => o.Ignore());
    }
}
