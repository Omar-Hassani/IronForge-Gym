using System.Security.Claims;
using GymApp.Application.Common.Exceptions;
using GymApp.Application.Common.Models;
using Microsoft.AspNetCore.Mvc;

namespace GymApp.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public abstract class BaseApiController : ControllerBase
{
    protected string CurrentUserId =>
        User.FindFirstValue(ClaimTypes.NameIdentifier) ?? throw new UnauthorizedException();

    protected ActionResult<ApiResponse<T>> OkResponse<T>(T data, string? message = null) =>
        Ok(ApiResponse<T>.Ok(data, message));

    protected ActionResult<ApiResponse<T>> CreatedResponse<T>(string actionName, object routeValues, T data, string? message = null) =>
        CreatedAtAction(actionName, routeValues, ApiResponse<T>.Ok(data, message));

    protected ActionResult<ApiResponse> OkMessage(string message) => Ok(ApiResponse.Ok(message));
}
