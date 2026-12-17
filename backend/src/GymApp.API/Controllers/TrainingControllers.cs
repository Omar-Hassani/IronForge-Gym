using GymApp.Application.Common.Models;
using GymApp.Application.Features.Plans;
using GymApp.Application.Features.Progress;
using GymApp.Domain.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymApp.API.Controllers;

[Authorize]
[Route("api/workout-plans")]
public class WorkoutPlansController(IWorkoutPlanService plans) : BaseApiController
{
    private const string Staff = $"{Roles.Admin},{Roles.Trainer}";

    /// <summary>The member's active weekly plan (data is null when none is assigned).</summary>
    [Authorize(Roles = Roles.Member)]
    [HttpGet("me")]
    public async Task<ActionResult<ApiResponse<WorkoutPlanDto?>>> GetMine(CancellationToken ct) =>
        OkResponse(await plans.GetMyActiveAsync(ct));

    [Authorize(Roles = Roles.Member)]
    [HttpGet("me/today")]
    public async Task<ActionResult<ApiResponse<TodayWorkoutDto>>> GetToday(CancellationToken ct) =>
        OkResponse(await plans.GetMyTodayAsync(ct));

    /// <summary>Admins see all plans; trainers see plans of their assigned members.</summary>
    [Authorize(Roles = Staff)]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<WorkoutPlanSummaryDto>>>> GetAll([FromQuery] PlanQuery query, CancellationToken ct) =>
        OkResponse(await plans.GetAllAsync(query, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<WorkoutPlanDto>>> GetById(int id, CancellationToken ct) =>
        OkResponse(await plans.GetByIdAsync(id, ct));

    [Authorize(Roles = Staff)]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<WorkoutPlanDto>>> Create(UpsertWorkoutPlanRequest request, CancellationToken ct)
    {
        var dto = await plans.CreateAsync(request, ct);
        return CreatedResponse(nameof(GetById), new { id = dto.Id }, dto, "Workout plan created.");
    }

    [Authorize(Roles = Staff)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<WorkoutPlanDto>>> Update(int id, UpsertWorkoutPlanRequest request, CancellationToken ct) =>
        OkResponse(await plans.UpdateAsync(id, request, ct), "Workout plan updated.");

    [Authorize(Roles = Staff)]
    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse>> Delete(int id, CancellationToken ct)
    {
        await plans.DeleteAsync(id, ct);
        return OkMessage("Workout plan deleted.");
    }
}

[Authorize]
[Route("api/nutrition-plans")]
public class NutritionPlansController(INutritionPlanService plans) : BaseApiController
{
    private const string Staff = $"{Roles.Admin},{Roles.Trainer}";

    [Authorize(Roles = Roles.Member)]
    [HttpGet("me")]
    public async Task<ActionResult<ApiResponse<NutritionPlanDto?>>> GetMine(CancellationToken ct) =>
        OkResponse(await plans.GetMyActiveAsync(ct));

    [Authorize(Roles = Staff)]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<NutritionPlanSummaryDto>>>> GetAll([FromQuery] PlanQuery query, CancellationToken ct) =>
        OkResponse(await plans.GetAllAsync(query, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<NutritionPlanDto>>> GetById(int id, CancellationToken ct) =>
        OkResponse(await plans.GetByIdAsync(id, ct));

    [Authorize(Roles = Staff)]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<NutritionPlanDto>>> Create(UpsertNutritionPlanRequest request, CancellationToken ct)
    {
        var dto = await plans.CreateAsync(request, ct);
        return CreatedResponse(nameof(GetById), new { id = dto.Id }, dto, "Nutrition plan created.");
    }

    [Authorize(Roles = Staff)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<NutritionPlanDto>>> Update(int id, UpsertNutritionPlanRequest request, CancellationToken ct) =>
        OkResponse(await plans.UpdateAsync(id, request, ct), "Nutrition plan updated.");

    [Authorize(Roles = Staff)]
    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse>> Delete(int id, CancellationToken ct)
    {
        await plans.DeleteAsync(id, ct);
        return OkMessage("Nutrition plan deleted.");
    }
}

[Authorize]
[Route("api/progress")]
public class ProgressController(IProgressService progress) : BaseApiController
{
    [Authorize(Roles = Roles.Member)]
    [HttpGet("me")]
    public async Task<ActionResult<ApiResponse<ProgressOverviewDto>>> GetMine(CancellationToken ct) =>
        OkResponse(await progress.GetMyOverviewAsync(ct));

    /// <summary>Admin, or the member's assigned trainer.</summary>
    [Authorize(Roles = $"{Roles.Admin},{Roles.Trainer}")]
    [HttpGet("member/{memberProfileId:int}")]
    public async Task<ActionResult<ApiResponse<ProgressOverviewDto>>> GetForMember(int memberProfileId, CancellationToken ct) =>
        OkResponse(await progress.GetMemberOverviewAsync(memberProfileId, ct));

    [Authorize(Roles = Roles.Member)]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<ProgressEntryDto>>> Create(UpsertProgressEntryRequest request, CancellationToken ct) =>
        OkResponse(await progress.CreateAsync(request, ct), "Progress entry added.");

    [Authorize(Roles = Roles.Member)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<ProgressEntryDto>>> Update(int id, UpsertProgressEntryRequest request, CancellationToken ct) =>
        OkResponse(await progress.UpdateAsync(id, request, ct), "Progress entry updated.");

    [Authorize(Roles = Roles.Member)]
    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse>> Delete(int id, CancellationToken ct)
    {
        await progress.DeleteAsync(id, ct);
        return OkMessage("Progress entry deleted.");
    }
}
