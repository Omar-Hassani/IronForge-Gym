using AutoMapper;
using FluentValidation;
using GymApp.Application.Common.Models;
using GymApp.Application.Features.Trainers;
using GymApp.Domain.Entities;

namespace GymApp.Application.Features.Content;

// ================================================================== Transformations

public class TransformationDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string BeforeImageUrl { get; set; } = string.Empty;
    public string AfterImageUrl { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int DurationWeeks { get; set; }
    public bool IsFeatured { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class TransformationQuery : QueryParameters
{
    public bool? FeaturedOnly { get; set; }
}

public class UpsertTransformationRequest
{
    public string Title { get; set; } = string.Empty;
    public string BeforeImageUrl { get; set; } = string.Empty;
    public string AfterImageUrl { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int DurationWeeks { get; set; }
    public bool IsFeatured { get; set; }
}

public class UpsertTransformationRequestValidator : AbstractValidator<UpsertTransformationRequest>
{
    public UpsertTransformationRequestValidator()
    {
        RuleFor(x => x.Title).NotEmpty().MaximumLength(150);
        RuleFor(x => x.BeforeImageUrl).NotEmpty().MaximumLength(500).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid image URL.");
        RuleFor(x => x.AfterImageUrl).NotEmpty().MaximumLength(500).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid image URL.");
        RuleFor(x => x.Description).MaximumLength(2000);
        RuleFor(x => x.DurationWeeks).InclusiveBetween(1, 520);
    }
}

// ================================================================== Blog

public class BlogPostListDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string? CoverImageUrl { get; set; }
    public DateTime? PublishedDate { get; set; }
    public bool IsPublished { get; set; }
    public string? AuthorName { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class BlogPostDto : BlogPostListDto
{
    public string Content { get; set; } = string.Empty;

    /// <summary>Approximate reading time (200 words/minute, HTML tags ignored).</summary>
    public int ReadingMinutes { get; set; }
}

public class BlogPostQuery : QueryParameters
{
    /// <summary>Admin only: filter by published state (public endpoints always return published posts).</summary>
    public bool? IsPublished { get; set; }
}

public class UpsertBlogPostRequest
{
    public string Title { get; set; } = string.Empty;

    /// <summary>Optional; generated from the title when empty.</summary>
    public string? Slug { get; set; }
    public string? Summary { get; set; }
    public string Content { get; set; } = string.Empty;
    public string? CoverImageUrl { get; set; }
    public bool IsPublished { get; set; }
    public DateTime? PublishedDate { get; set; }
}

public class UpsertBlogPostRequestValidator : AbstractValidator<UpsertBlogPostRequest>
{
    public UpsertBlogPostRequestValidator()
    {
        RuleFor(x => x.Title).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Slug).MaximumLength(200)
            .Matches(@"^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$").When(x => !string.IsNullOrWhiteSpace(x.Slug))
            .WithMessage("Slug may contain only letters, digits and single dashes.");
        RuleFor(x => x.Summary).MaximumLength(500);
        RuleFor(x => x.Content).NotEmpty().MaximumLength(200_000);
        RuleFor(x => x.CoverImageUrl).MaximumLength(500).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid image URL.");
    }
}

// ================================================================== Testimonials

public class TestimonialDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Role { get; set; }
    public string Content { get; set; } = string.Empty;
    public int Rating { get; set; }
    public string? ImageUrl { get; set; }
    public bool IsActive { get; set; }
}

public class UpsertTestimonialRequest
{
    public string Name { get; set; } = string.Empty;
    public string? Role { get; set; }
    public string Content { get; set; } = string.Empty;
    public int Rating { get; set; } = 5;
    public string? ImageUrl { get; set; }
    public bool IsActive { get; set; } = true;
}

public class UpsertTestimonialRequestValidator : AbstractValidator<UpsertTestimonialRequest>
{
    public UpsertTestimonialRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Role).MaximumLength(100);
        RuleFor(x => x.Content).NotEmpty().MaximumLength(1000);
        RuleFor(x => x.Rating).InclusiveBetween(1, 5);
        RuleFor(x => x.ImageUrl).MaximumLength(500).Must(UrlRules.BeValidUrlOrEmpty).WithMessage("Invalid image URL.");
    }
}

// ================================================================== Contact messages

public class ContactMessageDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? Subject { get; set; }
    public string Message { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class ContactMessageQuery : QueryParameters
{
    public bool? IsRead { get; set; }
}

public class CreateContactMessageRequest
{
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? Subject { get; set; }
    public string Message { get; set; } = string.Empty;
}

public record MarkMessageReadRequest(bool IsRead);

public class CreateContactMessageRequestValidator : AbstractValidator<CreateContactMessageRequest>
{
    public CreateContactMessageRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(256);
        RuleFor(x => x.Phone).MaximumLength(20).Matches(@"^\+?[0-9\s\-]{7,20}$")
            .When(x => !string.IsNullOrWhiteSpace(x.Phone)).WithMessage("Invalid phone number.");
        RuleFor(x => x.Subject).MaximumLength(200);
        RuleFor(x => x.Message).NotEmpty().MinimumLength(10).MaximumLength(4000);
    }
}

// ================================================================== Mapping

public class ContentMappingProfile : Profile
{
    public ContentMappingProfile()
    {
        CreateMap<Transformation, TransformationDto>();
        CreateMap<UpsertTransformationRequest, Transformation>();

        CreateMap<BlogPost, BlogPostListDto>()
            .ForMember(d => d.AuthorName, o => o.MapFrom(s => s.Author != null ? s.Author.FirstName + " " + s.Author.LastName : null));
        CreateMap<BlogPost, BlogPostDto>()
            .IncludeBase<BlogPost, BlogPostListDto>()
            .ForMember(d => d.ReadingMinutes, o => o.Ignore());
        CreateMap<UpsertBlogPostRequest, BlogPost>()
            .ForMember(d => d.Slug, o => o.Ignore())
            .ForMember(d => d.PublishedDate, o => o.Ignore());

        CreateMap<Testimonial, TestimonialDto>();
        CreateMap<UpsertTestimonialRequest, Testimonial>();

        CreateMap<ContactMessage, ContactMessageDto>();
        CreateMap<CreateContactMessageRequest, ContactMessage>();
    }
}
