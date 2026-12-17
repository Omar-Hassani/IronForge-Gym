using GymApp.Application.Common.Helpers;
using GymApp.Application.Common.Models;
using GymApp.Application.Features.Members;
using GymApp.Domain.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymApp.API.Controllers;

public record SetActiveRequest(bool IsActive);

[Authorize]
[Route("api/members")]
public class MembersController(IMemberService members) : BaseApiController
{
    // ------------------------------------------------------------ member self-service

    [Authorize(Roles = Roles.Member)]
    [HttpGet("me")]
    public async Task<ActionResult<ApiResponse<MemberDetailDto>>> GetMe(CancellationToken ct) =>
        OkResponse(await members.GetMyProfileAsync(ct));

    [Authorize(Roles = Roles.Member)]
    [HttpPut("me")]
    public async Task<ActionResult<ApiResponse<MemberDetailDto>>> UpdateMe(UpdateMyProfileRequest request, CancellationToken ct) =>
        OkResponse(await members.UpdateMyProfileAsync(request, ct), "Profile updated.");

    // ------------------------------------------------------------ admin

    [Authorize(Roles = Roles.Admin)]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<MemberListDto>>>> GetAll([FromQuery] MemberQuery query, CancellationToken ct) =>
        OkResponse(await members.GetAllAsync(query, ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpGet("lookup")]
    public async Task<ActionResult<ApiResponse<List<LookupDto>>>> Lookup([FromQuery] string? search, CancellationToken ct) =>
        OkResponse(await members.GetLookupAsync(search, ct));

    /// <summary>Admin, or the member's assigned trainer.</summary>
    [Authorize(Roles = $"{Roles.Admin},{Roles.Trainer}")]
    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<MemberDetailDto>>> GetById(int id, CancellationToken ct) =>
        OkResponse(await members.GetByIdAsync(id, ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<MemberDetailDto>>> Create(CreateMemberRequest request, CancellationToken ct)
    {
        var dto = await members.CreateAsync(request, ct);
        return CreatedResponse(nameof(GetById), new { id = dto.Id }, dto, "Member created.");
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<MemberDetailDto>>> Update(int id, UpdateMemberRequest request, CancellationToken ct) =>
        OkResponse(await members.UpdateAsync(id, request, ct), "Member updated.");

    [Authorize(Roles = Roles.Admin)]
    [HttpPatch("{id:int}/status")]
    public async Task<ActionResult<ApiResponse>> SetStatus(int id, SetActiveRequest request, CancellationToken ct)
    {
        await members.SetActiveAsync(id, request.IsActive, ct);
        return OkMessage(request.IsActive ? "Member activated." : "Member deactivated.");
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpPatch("{id:int}/trainer")]
    public async Task<ActionResult<ApiResponse>> AssignTrainer(int id, AssignTrainerRequest request, CancellationToken ct)
    {
        await members.AssignTrainerAsync(id, request.TrainerId, ct);
        return OkMessage("Trainer assignment updated.");
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse>> Delete(int id, CancellationToken ct)
    {
        await members.DeleteAsync(id, ct);
        return OkMessage("Member deleted.");
    }
}
