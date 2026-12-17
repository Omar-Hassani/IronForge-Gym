using System.Text.Json;
using GymApp.Application.Common.Exceptions;
using GymApp.Application.Common.Models;
using Microsoft.EntityFrameworkCore;

namespace GymApp.API.Middleware;

/// <summary>Converts every unhandled exception into a consistent <see cref="ApiResponse"/> payload.</summary>
public class ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger, IHostEnvironment env)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.Create(System.Text.Unicode.UnicodeRanges.All)
    };

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            // Client disconnected; nothing to send.
        }
        catch (Exception ex)
        {
            await HandleAsync(context, ex);
        }
    }

    private async Task HandleAsync(HttpContext context, Exception ex)
    {
        int status;
        ApiResponse body;

        switch (ex)
        {
            case ValidationException ve:
                status = ve.StatusCode;
                body = ApiResponse.Fail(ve.Message, ve.Errors);
                break;
            case AppException ae:
                status = ae.StatusCode;
                body = ApiResponse.Fail(ae.Message);
                break;
            case DbUpdateConcurrencyException:
                status = StatusCodes.Status409Conflict;
                body = ApiResponse.Fail("The record was modified by another user. Please reload and try again.");
                break;
            case DbUpdateException dbEx when dbEx.InnerException?.Message.Contains("REFERENCE constraint") == true:
                status = StatusCodes.Status409Conflict;
                body = ApiResponse.Fail("This record is in use by other data and cannot be deleted.");
                break;
            case DbUpdateException dbEx when dbEx.InnerException?.Message.Contains("duplicate key") == true:
                status = StatusCodes.Status409Conflict;
                body = ApiResponse.Fail("A record with the same unique value already exists.");
                break;
            default:
                status = StatusCodes.Status500InternalServerError;
                body = ApiResponse.Fail(env.IsDevelopment() ? ex.Message : "An unexpected error occurred. Please try again later.");
                break;
        }

        if (status >= 500)
            logger.LogError(ex, "Unhandled exception for {Method} {Path}", context.Request.Method, context.Request.Path);
        else
            logger.LogInformation("Request {Method} {Path} failed with {Status}: {Message}",
                context.Request.Method, context.Request.Path, status, ex.Message);

        if (context.Response.HasStarted) return;

        context.Response.Clear();
        context.Response.StatusCode = status;
        context.Response.ContentType = "application/json";
        await context.Response.WriteAsync(JsonSerializer.Serialize(body, JsonOptions));
    }
}
