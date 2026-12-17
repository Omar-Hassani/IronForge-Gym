using GymApp.Application.Common.Helpers;
using GymApp.Application.Common.Models;
using GymApp.Application.Features.Classes;
using GymApp.Application.Features.Dashboard;
using GymApp.Application.Features.Trainers;
using GymApp.Domain.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymApp.API.Controllers;

[Route("api/trainers")]
public class TrainersController(ITrainerService trainers, ITrainerPortalService portal, IGymClassService classes) : BaseApiController
{
    // ------------------------------------------------------------ public

    [AllowAnonymous]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<TrainerDto>>>> GetPublic([FromQuery] TrainerQuery query, CancellationToken ct) =>
        OkResponse(await trainers.GetPublicAsync(query, ct));

    [AllowAnonymous]
    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<TrainerDetailDto>>> GetPublicById(int id, CancellationToken ct) =>
        OkResponse(await trainers.GetPublicByIdAsync(id, ct));

    // ------------------------------------------------------------ admin

    [Authorize(Roles = Roles.Admin)]
    [HttpGet("lookup")]
    public async Task<ActionResult<ApiResponse<List<LookupDto>>>> Lookup(CancellationToken ct) =>
        OkResponse(await trainers.GetLookupAsync(ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpGet("admin")]
    public async Task<ActionResult<ApiResponse<PagedResult<TrainerAdminDto>>>> GetAdminList([FromQuery] TrainerQuery query, CancellationToken ct) =>
        OkResponse(await trainers.GetAdminListAsync(query, ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpGet("admin/{id:int}")]
    public async Task<ActionResult<ApiResponse<TrainerAdminDto>>> GetAdminById(int id, CancellationToken ct) =>
        OkResponse(await trainers.GetAdminByIdAsync(id, ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<TrainerAdminDto>>> Create(CreateTrainerRequest request, CancellationToken ct)
    {
        var dto = await trainers.CreateAsync(request, ct);
        return CreatedResponse(nameof(GetAdminById), new { id = dto.Id }, dto, "Trainer created.");
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<TrainerAdminDto>>> Update(int id, UpdateTrainerRequest request, CancellationToken ct) =>
        OkResponse(await trainers.UpdateAsync(id, request, ct), "Trainer updated.");

    [Authorize(Roles = Roles.Admin)]
    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse>> Delete(int id, CancellationToken ct)
    {
        await trainers.DeleteAsync(id, ct);
        return OkMessage("Trainer deleted.");
    }

    // ------------------------------------------------------------ trainer portal

    [Authorize(Roles = Roles.Trainer)]
    [HttpGet("me")]
    public async Task<ActionResult<ApiResponse<TrainerAdminDto>>> GetMe(CancellationToken ct) =>
        OkResponse(await trainers.GetMyProfileAsync(ct));

    [Authorize(Roles = Roles.Trainer)]
    [HttpPut("me")]
    public async Task<ActionResult<ApiResponse<TrainerAdminDto>>> UpdateMe(UpdateMyTrainerProfileRequest request, CancellationToken ct) =>
        OkResponse(await trainers.UpdateMyProfileAsync(request, ct), "Profile updated.");

    [Authorize(Roles = Roles.Trainer)]
    [HttpGet("me/dashboard")]
    public async Task<ActionResult<ApiResponse<TrainerDashboardDto>>> Dashboard(CancellationToken ct) =>
        OkResponse(await portal.GetDashboardAsync(ct));

    [Authorize(Roles = Roles.Trainer)]
    [HttpGet("me/members")]
    public async Task<ActionResult<ApiResponse<PagedResult<TrainerMemberDto>>>> MyMembers([FromQuery] QueryParameters query, CancellationToken ct) =>
        OkResponse(await portal.GetMyMembersAsync(query, ct));

    /// <summary>The trainer's classes for the 7 days starting at <paramref name="from"/> (default today), with booking counts.</summary>
    [Authorize(Roles = Roles.Trainer)]
    [HttpGet("me/schedule")]
    public async Task<ActionResult<ApiResponse<List<ScheduleItemDto>>>> MySchedule([FromQuery] DateOnly? from, CancellationToken ct) =>
        OkResponse(await classes.GetMyTrainerScheduleAsync(from, ct));
}
