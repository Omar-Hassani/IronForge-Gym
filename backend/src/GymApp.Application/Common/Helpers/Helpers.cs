using System.Text;
using GymApp.Application.Common.Interfaces;

namespace GymApp.Application.Common.Helpers;

public static class SlugHelper
{
    /// <summary>
    /// Builds a URL slug. Letters/digits of any script are kept (so Arabic titles produce Arabic slugs),
    /// everything else becomes a single dash.
    /// </summary>
    public static string Generate(string text)
    {
        if (string.IsNullOrWhiteSpace(text)) return string.Empty;

        var sb = new StringBuilder(text.Length);
        var lastDash = false;
        foreach (var ch in text.Trim().ToLowerInvariant())
        {
            if (char.IsLetterOrDigit(ch))
            {
                sb.Append(ch);
                lastDash = false;
            }
            else if (!lastDash && sb.Length > 0)
            {
                sb.Append('-');
                lastDash = true;
            }
        }

        var slug = sb.ToString().Trim('-');
        return slug.Length > 200 ? slug[..200].Trim('-') : slug;
    }
}

public static class FileStorageExtensions
{
    /// <summary>Deletes the previously stored file when an image URL is replaced or cleared.</summary>
    public static void DeleteIfReplaced(this IFileStorageService storage, string? oldUrl, string? newUrl)
    {
        if (!string.IsNullOrWhiteSpace(oldUrl) && !string.Equals(oldUrl, newUrl, StringComparison.OrdinalIgnoreCase))
            storage.Delete(oldUrl);
    }
}

public record LookupDto(int Id, string Name);

public static class IdentityErrors
{
    public static GymApp.Application.Common.Exceptions.ValidationException ToValidation(Microsoft.AspNetCore.Identity.IdentityResult result) =>
        new(result.Errors
            .GroupBy(e => e.Code.Contains("Password") ? "password" : e.Code.Contains("Email") || e.Code.Contains("UserName") ? "email" : "general")
            .ToDictionary(g => g.Key, g => g.Select(e => e.Description).ToArray()));
}
