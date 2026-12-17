using GymApp.Application.Common.Models;
using GymApp.Application.Features.Classes;
using GymApp.Domain.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymApp.API.Controllers;

[Route("api/classes")]
public class ClassesController(IGymClassService classes) : BaseApiController
{
    /// <summary>
    /// Weekly schedule: one occurrence of every active class in the 7 days starting at <paramref name="from"/>
    /// (default: today) with live booking counts. Signed-in members also get their own booking state.
    /// </summary>
    [AllowAnonymous]
    [HttpGet("schedule")]
    public async Task<ActionResult<ApiResponse<List<ScheduleItemDto>>>> Schedule([FromQuery] DateOnly? from, CancellationToken ct) =>
        OkResponse(await classes.GetWeeklyScheduleAsync(from, ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<GymClassDto>>>> GetAll([FromQuery] GymClassQuery query, CancellationToken ct) =>
        OkResponse(await classes.GetAllAsync(query, ct));

    [AllowAnonymous]
    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<GymClassDto>>> GetById(int id, CancellationToken ct) =>
        OkResponse(await classes.GetByIdAsync(id, ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<GymClassDto>>> Create(UpsertGymClassRequest request, CancellationToken ct)
    {
        var dto = await classes.CreateAsync(request, ct);
        return CreatedResponse(nameof(GetById), new { id = dto.Id }, dto, "Class created.");
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<GymClassDto>>> Update(int id, UpsertGymClassRequest request, CancellationToken ct) =>
        OkResponse(await classes.UpdateAsync(id, request, ct), "Class updated.");

    [Authorize(Roles = Roles.Admin)]
    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse>> Delete(int id, CancellationToken ct)
    {
        await classes.DeleteAsync(id, ct);
        return OkMessage("Class deleted.");
    }

    /// <summary>Bookings for one session of a class (admin, or the class trainer).</summary>
    [Authorize(Roles = $"{Roles.Admin},{Roles.Trainer}")]
    [HttpGet("{id:int}/roster")]
    public async Task<ActionResult<ApiResponse<ClassRosterDto>>> Roster(int id, [FromQuery] DateOnly date, CancellationToken ct) =>
        OkResponse(await classes.GetRosterAsync(id, date, ct));
}

[Authorize]
[Route("api/bookings")]
public class BookingsController(IClassBookingService bookings) : BaseApiController
{
    [Authorize(Roles = Roles.Member)]
    [HttpGet("me")]
    public async Task<ActionResult<ApiResponse<PagedResult<ClassBookingDto>>>> GetMine([FromQuery] BookingQuery query, CancellationToken ct) =>
        OkResponse(await bookings.GetMyBookingsAsync(query, ct));

    [Authorize(Roles = Roles.Member)]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<ClassBookingDto>>> Book(CreateBookingRequest request, CancellationToken ct) =>
        OkResponse(await bookings.BookAsync(request, ct), "Class booked successfully.");

    /// <summary>Cancel a booking (the member who made it, or an admin).</summary>
    [Authorize(Roles = $"{Roles.Member},{Roles.Admin}")]
    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse>> Cancel(int id, CancellationToken ct)
    {
        await bookings.CancelAsync(id, ct);
        return OkMessage("Booking cancelled.");
    }

    [Authorize(Roles = $"{Roles.Admin},{Roles.Trainer}")]
    [HttpPatch("{id:int}/attendance")]
    public async Task<ActionResult<ApiResponse<ClassBookingDto>>> Attendance(int id, UpdateAttendanceRequest request, CancellationToken ct) =>
        OkResponse(await bookings.UpdateAttendanceAsync(id, request.Status, ct), "Attendance updated.");
}
