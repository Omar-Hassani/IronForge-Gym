namespace GymApp.Application.Common;

public class JwtSettings
{
    public const string SectionName = "Jwt";
    public string Secret { get; set; } = string.Empty;
    public string Issuer { get; set; } = string.Empty;
    public string Audience { get; set; } = string.Empty;
    public int AccessTokenMinutes { get; set; } = 15;
    public int RefreshTokenDays { get; set; } = 7;
}

public class ClientAppSettings
{
    public const string SectionName = "ClientApp";
    public string BaseUrl { get; set; } = "http://localhost:4200";
}

public class EmailSettings
{
    public const string SectionName = "Email";

    /// <summary>When false, emails are written to the log instead of being sent (useful in development).</summary>
    public bool Enabled { get; set; }
    public string Host { get; set; } = string.Empty;
    public int Port { get; set; } = 587;
    public bool UseSsl { get; set; } = true;
    public string UserName { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string FromEmail { get; set; } = "no-reply@ironforge.gym";
    public string FromName { get; set; } = "IronForge Gym";
}

public class GymSettings
{
    public const string SectionName = "Gym";

    /// <summary>IANA or Windows time zone id used for "today" (class bookings, subscriptions).</summary>
    public string TimeZoneId { get; set; } = "Africa/Cairo";

    /// <summary>How many days ahead members may book a class.</summary>
    public int BookingWindowDays { get; set; } = 14;

    /// <summary>Show a renewal alert when the subscription ends within this many days.</summary>
    public int RenewalAlertDays { get; set; } = 7;
}

public class FileStorageSettings
{
    public const string SectionName = "FileStorage";
    public long MaxFileSizeBytes { get; set; } = 5 * 1024 * 1024;
    public string[] AllowedExtensions { get; set; } = [".jpg", ".jpeg", ".png", ".webp", ".gif"];
}
