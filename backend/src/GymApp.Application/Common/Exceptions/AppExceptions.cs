namespace GymApp.Application.Common.Exceptions;

public abstract class AppException(string message, int statusCode) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
}

public class NotFoundException : AppException
{
    public NotFoundException(string message) : base(message, 404) { }
    public NotFoundException(string entity, object key) : base($"{entity} with id '{key}' was not found.", 404) { }
}

public class BadRequestException(string message) : AppException(message, 400);

public class ConflictException(string message) : AppException(message, 409);

public class ForbiddenException(string message = "You do not have permission to perform this action.")
    : AppException(message, 403);

public class UnauthorizedException(string message = "Unauthorized.") : AppException(message, 401);

public class ValidationException : AppException
{
    public IDictionary<string, string[]> Errors { get; }

    public ValidationException(IDictionary<string, string[]> errors)
        : base("One or more validation errors occurred.", 400) => Errors = errors;

    public ValidationException(string field, string error)
        : this(new Dictionary<string, string[]> { [field] = [error] }) { }
}
