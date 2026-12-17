using System.Linq.Expressions;
using System.Text.RegularExpressions;
using AutoMapper;
using AutoMapper.QueryableExtensions;
using GymApp.Application.Common.Exceptions;
using GymApp.Application.Common.Helpers;
using GymApp.Application.Common.Interfaces;
using GymApp.Application.Common.Models;
using GymApp.Application.Common.Services;
using GymApp.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace GymApp.Application.Features.Content;

// ================================================================== Transformations

public interface ITransformationService
{
    Task<PagedResult<TransformationDto>> GetAllAsync(TransformationQuery query, CancellationToken ct = default);
    Task<TransformationDto> GetByIdAsync(int id, CancellationToken ct = default);
    Task<TransformationDto> CreateAsync(UpsertTransformationRequest request, CancellationToken ct = default);
    Task<TransformationDto> UpdateAsync(int id, UpsertTransformationRequest request, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class TransformationService(IUnitOfWork uow, IMapper mapper, IFileStorageService files) : ITransformationService
{
    public Task<PagedResult<TransformationDto>> GetAllAsync(TransformationQuery q, CancellationToken ct = default)
    {
        var query = uow.Transformations.QueryNoTracking();
        if (q.FeaturedOnly == true) query = query.Where(t => t.IsFeatured);
        if (!string.IsNullOrWhiteSpace(q.Search)) query = query.Where(t => t.Title.Contains(q.Search));

        return query.OrderByDescending(t => t.IsFeatured).ThenByDescending(t => t.CreatedAt)
            .ProjectTo<TransformationDto>(mapper.ConfigurationProvider)
            .ToPagedResultAsync(q, ct);
    }

    public async Task<TransformationDto> GetByIdAsync(int id, CancellationToken ct = default) =>
        mapper.Map<TransformationDto>(await uow.Transformations.GetByIdAsync(id, ct) ?? throw new NotFoundException("Transformation", id));

    public async Task<TransformationDto> CreateAsync(UpsertTransformationRequest request, CancellationToken ct = default)
    {
        var entity = mapper.Map<Transformation>(request);
        await uow.Transformations.AddAsync(entity, ct);
        await uow.SaveChangesAsync(ct);
        return mapper.Map<TransformationDto>(entity);
    }

    public async Task<TransformationDto> UpdateAsync(int id, UpsertTransformationRequest request, CancellationToken ct = default)
    {
        var entity = await uow.Transformations.GetByIdAsync(id, ct) ?? throw new NotFoundException("Transformation", id);
        files.DeleteIfReplaced(entity.BeforeImageUrl, request.BeforeImageUrl);
        files.DeleteIfReplaced(entity.AfterImageUrl, request.AfterImageUrl);
        mapper.Map(request, entity);
        await uow.SaveChangesAsync(ct);
        return mapper.Map<TransformationDto>(entity);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var entity = await uow.Transformations.GetByIdAsync(id, ct) ?? throw new NotFoundException("Transformation", id);
        uow.Transformations.Remove(entity);
        await uow.SaveChangesAsync(ct);
        files.Delete(entity.BeforeImageUrl);
        files.Delete(entity.AfterImageUrl);
    }
}

// ================================================================== Blog

public interface IBlogService
{
    Task<PagedResult<BlogPostListDto>> GetPublishedAsync(BlogPostQuery query, CancellationToken ct = default);
    Task<BlogPostDto> GetPublishedBySlugAsync(string slug, CancellationToken ct = default);
    Task<PagedResult<BlogPostListDto>> GetAllAsync(BlogPostQuery query, CancellationToken ct = default);
    Task<BlogPostDto> GetByIdAsync(int id, CancellationToken ct = default);
    Task<BlogPostDto> CreateAsync(UpsertBlogPostRequest request, CancellationToken ct = default);
    Task<BlogPostDto> UpdateAsync(int id, UpsertBlogPostRequest request, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public partial class BlogService(
    IUnitOfWork uow, IMapper mapper, IFileStorageService files, IDateTimeProvider clock, ICurrentProfileService profile) : IBlogService
{
    private static readonly Dictionary<string, Expression<Func<BlogPost, object>>> SortMap = new()
    {
        ["title"] = p => p.Title,
        ["publisheddate"] = p => p.PublishedDate!,
        ["createdat"] = p => p.CreatedAt,
    };

    public Task<PagedResult<BlogPostListDto>> GetPublishedAsync(BlogPostQuery q, CancellationToken ct = default)
    {
        var now = clock.UtcNow;
        var query = uow.BlogPosts.QueryNoTracking().Where(p => p.IsPublished && p.PublishedDate <= now);
        if (!string.IsNullOrWhiteSpace(q.Search))
            query = query.Where(p => p.Title.Contains(q.Search) || (p.Summary != null && p.Summary.Contains(q.Search)));

        return query.OrderByDescending(p => p.PublishedDate)
            .ProjectTo<BlogPostListDto>(mapper.ConfigurationProvider)
            .ToPagedResultAsync(q, ct);
    }

    public async Task<BlogPostDto> GetPublishedBySlugAsync(string slug, CancellationToken ct = default)
    {
        var now = clock.UtcNow;
        var dto = await uow.BlogPosts.QueryNoTracking()
            .Where(p => p.Slug == slug && p.IsPublished && p.PublishedDate <= now)
            .ProjectTo<BlogPostDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Blog post not found.");
        return WithReadingTime(dto);
    }

    public Task<PagedResult<BlogPostListDto>> GetAllAsync(BlogPostQuery q, CancellationToken ct = default)
    {
        var query = uow.BlogPosts.QueryNoTracking();
        if (q.IsPublished.HasValue) query = query.Where(p => p.IsPublished == q.IsPublished);
        if (!string.IsNullOrWhiteSpace(q.Search))
            query = query.Where(p => p.Title.Contains(q.Search) || p.Slug.Contains(q.Search));

        return query.ApplySort(q, SortMap, p => p.CreatedAt, defaultDescending: true)
            .ProjectTo<BlogPostListDto>(mapper.ConfigurationProvider)
            .ToPagedResultAsync(q, ct);
    }

    public async Task<BlogPostDto> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var dto = await uow.BlogPosts.QueryNoTracking().Where(p => p.Id == id)
            .ProjectTo<BlogPostDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Blog post", id);
        return WithReadingTime(dto);
    }

    public async Task<BlogPostDto> CreateAsync(UpsertBlogPostRequest request, CancellationToken ct = default)
    {
        var post = mapper.Map<BlogPost>(request);
        post.Title = post.Title.Trim();
        post.Slug = await UniqueSlugAsync(request.Slug, request.Title, null, ct);
        post.AuthorId = profile.UserId;
        post.PublishedDate = request.IsPublished ? (request.PublishedDate?.ToUniversalTime() ?? clock.UtcNow) : request.PublishedDate?.ToUniversalTime();

        await uow.BlogPosts.AddAsync(post, ct);
        await uow.SaveChangesAsync(ct);
        return await GetByIdAsync(post.Id, ct);
    }

    public async Task<BlogPostDto> UpdateAsync(int id, UpsertBlogPostRequest request, CancellationToken ct = default)
    {
        var post = await uow.BlogPosts.GetByIdAsync(id, ct) ?? throw new NotFoundException("Blog post", id);
        files.DeleteIfReplaced(post.CoverImageUrl, request.CoverImageUrl);

        var wasPublished = post.IsPublished;
        mapper.Map(request, post);
        post.Title = post.Title.Trim();
        post.Slug = await UniqueSlugAsync(request.Slug, request.Title, id, ct);

        if (request.PublishedDate.HasValue) post.PublishedDate = request.PublishedDate.Value.ToUniversalTime();
        else if (request.IsPublished && (!wasPublished || post.PublishedDate == null)) post.PublishedDate = clock.UtcNow;

        await uow.SaveChangesAsync(ct);
        return await GetByIdAsync(id, ct);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var post = await uow.BlogPosts.GetByIdAsync(id, ct) ?? throw new NotFoundException("Blog post", id);
        uow.BlogPosts.Remove(post);
        await uow.SaveChangesAsync(ct);
        files.Delete(post.CoverImageUrl);
    }

    private async Task<string> UniqueSlugAsync(string? requested, string title, int? excludeId, CancellationToken ct)
    {
        var baseSlug = SlugHelper.Generate(string.IsNullOrWhiteSpace(requested) ? title : requested);
        if (string.IsNullOrEmpty(baseSlug)) baseSlug = "post";

        var slug = baseSlug;
        for (var i = 2; await uow.BlogPosts.AnyAsync(p => p.Slug == slug && p.Id != excludeId, ct); i++)
            slug = $"{baseSlug}-{i}";
        return slug;
    }

    [GeneratedRegex("<[^>]+>")]
    private static partial Regex HtmlTag();

    private static BlogPostDto WithReadingTime(BlogPostDto dto)
    {
        var words = HtmlTag().Replace(dto.Content, " ").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length;
        dto.ReadingMinutes = Math.Max(1, (int)Math.Ceiling(words / 200.0));
        return dto;
    }
}

// ================================================================== Testimonials

public interface ITestimonialService
{
    Task<List<TestimonialDto>> GetAllAsync(bool includeInactive, CancellationToken ct = default);
    Task<TestimonialDto> CreateAsync(UpsertTestimonialRequest request, CancellationToken ct = default);
    Task<TestimonialDto> UpdateAsync(int id, UpsertTestimonialRequest request, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class TestimonialService(IUnitOfWork uow, IMapper mapper, IFileStorageService files) : ITestimonialService
{
    public Task<List<TestimonialDto>> GetAllAsync(bool includeInactive, CancellationToken ct = default) =>
        uow.Testimonials.QueryNoTracking()
            .Where(t => includeInactive || t.IsActive)
            .OrderByDescending(t => t.CreatedAt)
            .ProjectTo<TestimonialDto>(mapper.ConfigurationProvider)
            .ToListAsync(ct);

    public async Task<TestimonialDto> CreateAsync(UpsertTestimonialRequest request, CancellationToken ct = default)
    {
        var entity = mapper.Map<Testimonial>(request);
        await uow.Testimonials.AddAsync(entity, ct);
        await uow.SaveChangesAsync(ct);
        return mapper.Map<TestimonialDto>(entity);
    }

    public async Task<TestimonialDto> UpdateAsync(int id, UpsertTestimonialRequest request, CancellationToken ct = default)
    {
        var entity = await uow.Testimonials.GetByIdAsync(id, ct) ?? throw new NotFoundException("Testimonial", id);
        files.DeleteIfReplaced(entity.ImageUrl, request.ImageUrl);
        mapper.Map(request, entity);
        await uow.SaveChangesAsync(ct);
        return mapper.Map<TestimonialDto>(entity);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var entity = await uow.Testimonials.GetByIdAsync(id, ct) ?? throw new NotFoundException("Testimonial", id);
        uow.Testimonials.Remove(entity);
        await uow.SaveChangesAsync(ct);
        files.Delete(entity.ImageUrl);
    }
}

// ================================================================== Contact messages

public interface IContactMessageService
{
    Task CreateAsync(CreateContactMessageRequest request, CancellationToken ct = default);
    Task<PagedResult<ContactMessageDto>> GetAllAsync(ContactMessageQuery query, CancellationToken ct = default);
    Task<ContactMessageDto> GetByIdAsync(int id, CancellationToken ct = default);
    Task SetReadAsync(int id, bool isRead, CancellationToken ct = default);
    Task DeleteAsync(int id, CancellationToken ct = default);
}

public class ContactMessageService(IUnitOfWork uow, IMapper mapper) : IContactMessageService
{
    public async Task CreateAsync(CreateContactMessageRequest request, CancellationToken ct = default)
    {
        var entity = mapper.Map<ContactMessage>(request);
        entity.Name = entity.Name.Trim();
        entity.Email = entity.Email.Trim();
        await uow.ContactMessages.AddAsync(entity, ct);
        await uow.SaveChangesAsync(ct);
    }

    public Task<PagedResult<ContactMessageDto>> GetAllAsync(ContactMessageQuery q, CancellationToken ct = default)
    {
        var query = uow.ContactMessages.QueryNoTracking();
        if (q.IsRead.HasValue) query = query.Where(m => m.IsRead == q.IsRead);
        if (!string.IsNullOrWhiteSpace(q.Search))
            query = query.Where(m => m.Name.Contains(q.Search) || m.Email.Contains(q.Search) ||
                                     (m.Subject != null && m.Subject.Contains(q.Search)));

        return query.OrderBy(m => m.IsRead).ThenByDescending(m => m.CreatedAt)
            .ProjectTo<ContactMessageDto>(mapper.ConfigurationProvider)
            .ToPagedResultAsync(q, ct);
    }

    public async Task<ContactMessageDto> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var entity = await uow.ContactMessages.GetByIdAsync(id, ct) ?? throw new NotFoundException("Message", id);
        if (!entity.IsRead)
        {
            entity.IsRead = true; // opening a message marks it as read
            await uow.SaveChangesAsync(ct);
        }
        return mapper.Map<ContactMessageDto>(entity);
    }

    public async Task SetReadAsync(int id, bool isRead, CancellationToken ct = default)
    {
        var entity = await uow.ContactMessages.GetByIdAsync(id, ct) ?? throw new NotFoundException("Message", id);
        entity.IsRead = isRead;
        await uow.SaveChangesAsync(ct);
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var entity = await uow.ContactMessages.GetByIdAsync(id, ct) ?? throw new NotFoundException("Message", id);
        uow.ContactMessages.Remove(entity);
        await uow.SaveChangesAsync(ct);
    }
}
