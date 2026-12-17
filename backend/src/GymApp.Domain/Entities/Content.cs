using GymApp.Domain.Common;

namespace GymApp.Domain.Entities;

public class Transformation : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string BeforeImageUrl { get; set; } = string.Empty;
    public string AfterImageUrl { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int DurationWeeks { get; set; }
    public bool IsFeatured { get; set; }
}

public class BlogPost : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string Content { get; set; } = string.Empty;
    public string? CoverImageUrl { get; set; }
    public DateTime? PublishedDate { get; set; }
    public bool IsPublished { get; set; }
    public string? AuthorId { get; set; }
    public ApplicationUser? Author { get; set; }
}

public class ContactMessage : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? Subject { get; set; }
    public string Message { get; set; } = string.Empty;
    public bool IsRead { get; set; }
}

/// <summary>Member testimonials shown on the home page.</summary>
public class Testimonial : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string? Role { get; set; }
    public string Content { get; set; } = string.Empty;
    public int Rating { get; set; } = 5;
    public string? ImageUrl { get; set; }
    public bool IsActive { get; set; } = true;
}
