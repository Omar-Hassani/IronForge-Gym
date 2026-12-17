using System.Net;
using System.Net.Mail;
using GymApp.Application.Common;
using GymApp.Application.Common.Exceptions;
using GymApp.Application.Common.Interfaces;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymApp.Infrastructure.Services;

/// <summary>Clock that reports "now" and "today" in the gym's configured time zone (Gym:TimeZoneId).</summary>
public class DateTimeProvider(IOptions<GymSettings> options) : IDateTimeProvider
{
    private readonly TimeZoneInfo _zone = ResolveZone(options.Value.TimeZoneId);

    public DateTime UtcNow => DateTime.UtcNow;
    public DateTime Now => TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, _zone);
    public DateOnly Today => DateOnly.FromDateTime(Now);

    private static TimeZoneInfo ResolveZone(string? id)
    {
        if (string.IsNullOrWhiteSpace(id)) return TimeZoneInfo.Utc;
        try { return TimeZoneInfo.FindSystemTimeZoneById(id); }
        catch (TimeZoneNotFoundException) { return TimeZoneInfo.Utc; }
    }
}

/// <summary>Sends email via SMTP; when disabled (development) it logs the email instead.</summary>
public class SmtpEmailService(IOptions<EmailSettings> options, ILogger<SmtpEmailService> logger) : IEmailService
{
    private readonly EmailSettings _settings = options.Value;

    public async Task SendAsync(string to, string subject, string htmlBody, CancellationToken ct = default)
    {
        if (!_settings.Enabled)
        {
            logger.LogInformation("Email sending disabled. To: {To} | Subject: {Subject}\n{Body}", to, subject, htmlBody);
            return;
        }

        using var message = new MailMessage
        {
            From = new MailAddress(_settings.FromEmail, _settings.FromName),
            Subject = subject,
            Body = htmlBody,
            IsBodyHtml = true
        };
        message.To.Add(to);

        using var client = new SmtpClient(_settings.Host, _settings.Port)
        {
            EnableSsl = _settings.UseSsl,
            Credentials = new NetworkCredential(_settings.UserName, _settings.Password)
        };

        try
        {
            await client.SendMailAsync(message, ct);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to send email to {To}", to);
            throw;
        }
    }
}

/// <summary>Stores uploaded images in wwwroot/uploads/{folder}.</summary>
public class LocalFileStorageService(IHostEnvironment env, IOptions<FileStorageSettings> options) : IFileStorageService
{
    private readonly FileStorageSettings _settings = options.Value;
    private string WebRoot => Path.Combine(env.ContentRootPath, "wwwroot");

    // Magic numbers used to verify the content really is an image (not just a renamed file).
    private static readonly Dictionary<string, byte[][]> Signatures = new()
    {
        [".jpg"] = [[0xFF, 0xD8, 0xFF]],
        [".jpeg"] = [[0xFF, 0xD8, 0xFF]],
        [".png"] = [[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]],
        [".gif"] = [[0x47, 0x49, 0x46, 0x38]],
        [".webp"] = [[0x52, 0x49, 0x46, 0x46]], // "RIFF"
    };

    public async Task<string> SaveAsync(Stream content, string fileName, string folder, CancellationToken ct = default)
    {
        var ext = Path.GetExtension(fileName).ToLowerInvariant();
        if (!_settings.AllowedExtensions.Contains(ext))
            throw new ValidationException("file", $"File type '{ext}' is not allowed. Allowed: {string.Join(", ", _settings.AllowedExtensions)}");

        if (content.CanSeek && content.Length > _settings.MaxFileSizeBytes)
            throw new ValidationException("file", $"File exceeds the maximum size of {_settings.MaxFileSizeBytes / 1024 / 1024} MB.");

        await using var buffer = new MemoryStream();
        await content.CopyToAsync(buffer, ct);
        if (buffer.Length == 0) throw new ValidationException("file", "File is empty.");
        if (buffer.Length > _settings.MaxFileSizeBytes)
            throw new ValidationException("file", $"File exceeds the maximum size of {_settings.MaxFileSizeBytes / 1024 / 1024} MB.");

        if (Signatures.TryGetValue(ext, out var sigs))
        {
            var bytes = buffer.GetBuffer();
            if (!sigs.Any(sig => buffer.Length >= sig.Length && bytes.AsSpan(0, sig.Length).SequenceEqual(sig)))
                throw new ValidationException("file", "File content does not match its extension.");
        }

        var safeFolder = string.Concat(folder.Where(char.IsLetterOrDigit)).ToLowerInvariant();
        var dir = Path.Combine(WebRoot, "uploads", safeFolder);
        Directory.CreateDirectory(dir);

        var newName = $"{Guid.NewGuid():N}{ext}";
        buffer.Position = 0;
        await using (var fs = File.Create(Path.Combine(dir, newName)))
            await buffer.CopyToAsync(fs, ct);

        return $"/uploads/{safeFolder}/{newName}";
    }

    public void Delete(string? relativeUrl)
    {
        if (string.IsNullOrWhiteSpace(relativeUrl) || !relativeUrl.StartsWith("/uploads/")) return;

        var full = Path.GetFullPath(Path.Combine(WebRoot, relativeUrl.TrimStart('/').Replace('/', Path.DirectorySeparatorChar)));
        var uploadsRoot = Path.GetFullPath(Path.Combine(WebRoot, "uploads"));
        if (!full.StartsWith(uploadsRoot, StringComparison.OrdinalIgnoreCase)) return; // path traversal guard

        if (File.Exists(full)) File.Delete(full);
    }
}
