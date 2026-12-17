using GymApp.Application.Common.Models;
using GymApp.Application.Features.Content;
using GymApp.Application.Features.Dashboard;
using GymApp.Domain.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace GymApp.API.Controllers;

[Route("api/transformations")]
public class TransformationsController(ITransformationService transformations) : BaseApiController
{
    [AllowAnonymous]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<TransformationDto>>>> GetAll([FromQuery] TransformationQuery query, CancellationToken ct) =>
        OkResponse(await transformations.GetAllAsync(query, ct));

    [AllowAnonymous]
    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<TransformationDto>>> GetById(int id, CancellationToken ct) =>
        OkResponse(await transformations.GetByIdAsync(id, ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<TransformationDto>>> Create(UpsertTransformationRequest request, CancellationToken ct)
    {
        var dto = await transformations.CreateAsync(request, ct);
        return CreatedResponse(nameof(GetById), new { id = dto.Id }, dto, "Transformation created.");
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<TransformationDto>>> Update(int id, UpsertTransformationRequest request, CancellationToken ct) =>
        OkResponse(await transformations.UpdateAsync(id, request, ct), "Transformation updated.");

    [Authorize(Roles = Roles.Admin)]
    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse>> Delete(int id, CancellationToken ct)
    {
        await transformations.DeleteAsync(id, ct);
        return OkMessage("Transformation deleted.");
    }
}

[Route("api/blog")]
public class BlogController(IBlogService blog) : BaseApiController
{
    // ------------------------------------------------------------ public

    [AllowAnonymous]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<BlogPostListDto>>>> GetPublished([FromQuery] BlogPostQuery query, CancellationToken ct) =>
        OkResponse(await blog.GetPublishedAsync(query, ct));

    [AllowAnonymous]
    [HttpGet("{slug}")]
    public async Task<ActionResult<ApiResponse<BlogPostDto>>> GetBySlug(string slug, CancellationToken ct) =>
        OkResponse(await blog.GetPublishedBySlugAsync(slug, ct));

    // ------------------------------------------------------------ admin

    [Authorize(Roles = Roles.Admin)]
    [HttpGet("admin")]
    public async Task<ActionResult<ApiResponse<PagedResult<BlogPostListDto>>>> GetAll([FromQuery] BlogPostQuery query, CancellationToken ct) =>
        OkResponse(await blog.GetAllAsync(query, ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpGet("admin/{id:int}")]
    public async Task<ActionResult<ApiResponse<BlogPostDto>>> GetById(int id, CancellationToken ct) =>
        OkResponse(await blog.GetByIdAsync(id, ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<BlogPostDto>>> Create(UpsertBlogPostRequest request, CancellationToken ct)
    {
        var dto = await blog.CreateAsync(request, ct);
        return CreatedResponse(nameof(GetById), new { id = dto.Id }, dto, "Post created.");
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<BlogPostDto>>> Update(int id, UpsertBlogPostRequest request, CancellationToken ct) =>
        OkResponse(await blog.UpdateAsync(id, request, ct), "Post updated.");

    [Authorize(Roles = Roles.Admin)]
    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse>> Delete(int id, CancellationToken ct)
    {
        await blog.DeleteAsync(id, ct);
        return OkMessage("Post deleted.");
    }
}

[Route("api/testimonials")]
public class TestimonialsController(ITestimonialService testimonials) : BaseApiController
{
    [AllowAnonymous]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<TestimonialDto>>>> GetAll([FromQuery] bool includeInactive, CancellationToken ct) =>
        OkResponse(await testimonials.GetAllAsync(includeInactive && User.IsInRole(Roles.Admin), ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<TestimonialDto>>> Create(UpsertTestimonialRequest request, CancellationToken ct) =>
        OkResponse(await testimonials.CreateAsync(request, ct), "Testimonial created.");

    [Authorize(Roles = Roles.Admin)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<TestimonialDto>>> Update(int id, UpsertTestimonialRequest request, CancellationToken ct) =>
        OkResponse(await testimonials.UpdateAsync(id, request, ct), "Testimonial updated.");

    [Authorize(Roles = Roles.Admin)]
    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse>> Delete(int id, CancellationToken ct)
    {
        await testimonials.DeleteAsync(id, ct);
        return OkMessage("Testimonial deleted.");
    }
}

[Route("api/contact-messages")]
public class ContactMessagesController(IContactMessageService messages) : BaseApiController
{
    /// <summary>Public contact form (rate limited).</summary>
    [AllowAnonymous]
    [EnableRateLimiting("public-forms")]
    [HttpPost]
    public async Task<ActionResult<ApiResponse>> Create(CreateContactMessageRequest request, CancellationToken ct)
    {
        await messages.CreateAsync(request, ct);
        return OkMessage("Thank you! Your message has been received. We'll get back to you soon.");
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<ContactMessageDto>>>> GetAll([FromQuery] ContactMessageQuery query, CancellationToken ct) =>
        OkResponse(await messages.GetAllAsync(query, ct));

    /// <summary>Returns the message and marks it as read.</summary>
    [Authorize(Roles = Roles.Admin)]
    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<ContactMessageDto>>> GetById(int id, CancellationToken ct) =>
        OkResponse(await messages.GetByIdAsync(id, ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpPatch("{id:int}/read")]
    public async Task<ActionResult<ApiResponse>> SetRead(int id, MarkMessageReadRequest request, CancellationToken ct)
    {
        await messages.SetReadAsync(id, request.IsRead, ct);
        return OkMessage(request.IsRead ? "Marked as read." : "Marked as unread.");
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse>> Delete(int id, CancellationToken ct)
    {
        await messages.DeleteAsync(id, ct);
        return OkMessage("Message deleted.");
    }
}

[Authorize(Roles = Roles.Admin)]
[Route("api/admin/dashboard")]
public class AdminDashboardController(IAdminDashboardService dashboard) : BaseApiController
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<AdminDashboardDto>>> Get(CancellationToken ct) =>
        OkResponse(await dashboard.GetAsync(ct));
}
