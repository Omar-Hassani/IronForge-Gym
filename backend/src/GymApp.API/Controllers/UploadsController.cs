using GymApp.Application.Common.Exceptions;
using GymApp.Application.Common.Interfaces;
using GymApp.Application.Common.Models;
using GymApp.Domain.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymApp.API.Controllers;

public record UploadResultDto(string Url);

/// <summary>
/// Image upload. The client uploads first, receives a relative URL (e.g. /uploads/trainers/abc.jpg)
/// and then sends that URL in the entity's create/update request.
/// </summary>
[Authorize]
[Route("api/uploads")]
public class UploadsController(IFileStorageService storage) : BaseApiController
{
    private static readonly Dictionary<string, string[]> FolderRoles = new(StringComparer.OrdinalIgnoreCase)
    {
        ["trainers"] = [Roles.Admin, Roles.Trainer],
        ["programs"] = [Roles.Admin],
        ["exercises"] = [Roles.Admin],
        ["transformations"] = [Roles.Admin],
        ["blog"] = [Roles.Admin],
        ["testimonials"] = [Roles.Admin],
        ["profiles"] = [Roles.Admin, Roles.Trainer, Roles.Member],
        ["progress"] = [Roles.Member],
    };

    [HttpPost]
    [RequestSizeLimit(10 * 1024 * 1024)]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ApiResponse<UploadResultDto>>> Upload(IFormFile? file, [FromForm] string folder, CancellationToken ct)
    {
        if (file is null || file.Length == 0) throw new ValidationException("file", "Please choose a file to upload.");

        if (!FolderRoles.TryGetValue(folder ?? string.Empty, out var roles))
            throw new ValidationException("folder", $"Unknown folder. Allowed: {string.Join(", ", FolderRoles.Keys)}");
        if (!roles.Any(User.IsInRole))
            throw new ForbiddenException("You are not allowed to upload to this folder.");

        await using var stream = file.OpenReadStream();
        var url = await storage.SaveAsync(stream, file.FileName, folder!, ct);
        return OkResponse(new UploadResultDto(url), "File uploaded.");
    }
}
