using GymApp.Application.Common.Models;
using GymApp.Application.Features.Catalog;
using GymApp.Domain.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymApp.API.Controllers;

[Route("api/membership-plans")]
public class MembershipPlansController(IMembershipPlanService plans) : BaseApiController
{
    private bool IsAdmin => User.IsInRole(Roles.Admin);

    /// <summary>Active plans (admins may pass includeInactive=true).</summary>
    [AllowAnonymous]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<MembershipPlanDto>>>> GetAll([FromQuery] bool includeInactive, CancellationToken ct) =>
        OkResponse(await plans.GetAllAsync(includeInactive && IsAdmin, ct));

    [AllowAnonymous]
    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<MembershipPlanDto>>> GetById(int id, CancellationToken ct) =>
        OkResponse(await plans.GetByIdAsync(id, IsAdmin, ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<MembershipPlanDto>>> Create(UpsertMembershipPlanRequest request, CancellationToken ct)
    {
        var dto = await plans.CreateAsync(request, ct);
        return CreatedResponse(nameof(GetById), new { id = dto.Id }, dto, "Plan created.");
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<MembershipPlanDto>>> Update(int id, UpsertMembershipPlanRequest request, CancellationToken ct) =>
        OkResponse(await plans.UpdateAsync(id, request, ct), "Plan updated.");

    [Authorize(Roles = Roles.Admin)]
    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse>> Delete(int id, CancellationToken ct)
    {
        await plans.DeleteAsync(id, ct);
        return OkMessage("Plan deleted.");
    }
}

[Route("api/programs")]
public class TrainingProgramsController(ITrainingProgramService programs) : BaseApiController
{
    private bool IsAdmin => User.IsInRole(Roles.Admin);

    [AllowAnonymous]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<TrainingProgramDto>>>> GetAll([FromQuery] TrainingProgramQuery query, CancellationToken ct) =>
        OkResponse(await programs.GetAllAsync(query, IsAdmin, ct));

    [AllowAnonymous]
    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<TrainingProgramDto>>> GetById(int id, CancellationToken ct) =>
        OkResponse(await programs.GetByIdAsync(id, IsAdmin, ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<TrainingProgramDto>>> Create(UpsertTrainingProgramRequest request, CancellationToken ct)
    {
        var dto = await programs.CreateAsync(request, ct);
        return CreatedResponse(nameof(GetById), new { id = dto.Id }, dto, "Program created.");
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<TrainingProgramDto>>> Update(int id, UpsertTrainingProgramRequest request, CancellationToken ct) =>
        OkResponse(await programs.UpdateAsync(id, request, ct), "Program updated.");

    [Authorize(Roles = Roles.Admin)]
    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse>> Delete(int id, CancellationToken ct)
    {
        await programs.DeleteAsync(id, ct);
        return OkMessage("Program deleted.");
    }
}

[Authorize]
[Route("api/exercises")]
public class ExercisesController(IExerciseService exercises) : BaseApiController
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<ExerciseDto>>>> GetAll([FromQuery] ExerciseQuery query, CancellationToken ct) =>
        OkResponse(await exercises.GetAllAsync(query, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<ExerciseDto>>> GetById(int id, CancellationToken ct) =>
        OkResponse(await exercises.GetByIdAsync(id, ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<ExerciseDto>>> Create(UpsertExerciseRequest request, CancellationToken ct)
    {
        var dto = await exercises.CreateAsync(request, ct);
        return CreatedResponse(nameof(GetById), new { id = dto.Id }, dto, "Exercise created.");
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<ExerciseDto>>> Update(int id, UpsertExerciseRequest request, CancellationToken ct) =>
        OkResponse(await exercises.UpdateAsync(id, request, ct), "Exercise updated.");

    [Authorize(Roles = Roles.Admin)]
    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse>> Delete(int id, CancellationToken ct)
    {
        await exercises.DeleteAsync(id, ct);
        return OkMessage("Exercise deleted.");
    }
}
