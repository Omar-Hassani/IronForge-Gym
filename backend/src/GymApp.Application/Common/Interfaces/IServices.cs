namespace GymApp.Application.Common.Interfaces;

/// <summary>Information about the authenticated user of the current request.</summary>
public interface ICurrentUserService
{
    string? UserId { get; }
    string? Email { get; }
    bool IsAuthenticated { get; }
    bool IsInRole(string role);
    string? IpAddress { get; }
}

public interface IEmailService
{
    Task SendAsync(string to, string subject, string htmlBody, CancellationToken ct = default);
}

public interface IFileStorageService
{
    /// <summary>Saves a file under wwwroot/uploads/{folder} and returns its public relative URL.</summary>
    Task<string> SaveAsync(Stream content, string fileName, string folder, CancellationToken ct = default);

    /// <summary>Deletes a previously uploaded file (ignores external URLs and missing files).</summary>
    void Delete(string? relativeUrl);
}

/// <summary>Clock abstraction. <see cref="Now"/> and <see cref="Today"/> are in the gym's local time zone.</summary>
public interface IDateTimeProvider
{
    DateTime UtcNow { get; }
    DateTime Now { get; }
    DateOnly Today { get; }
}
