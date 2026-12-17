using System.Reflection;
using FluentValidation;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace GymApp.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services, IConfiguration configuration)
    {
        var assembly = Assembly.GetExecutingAssembly();

        // AutoMapper 15+ uses a license key (free Community license available at automapper.io).
        // Without a key it still works but logs a warning.
        services.AddAutoMapper(cfg => cfg.LicenseKey = configuration["AutoMapper:LicenseKey"], assembly);
        services.AddValidatorsFromAssembly(assembly);

        // Application services (feature services) are registered here as they are added.
        foreach (var type in assembly.GetTypes()
                     .Where(t => t is { IsClass: true, IsAbstract: false } && t.Name.EndsWith("Service")))
        {
            var iface = type.GetInterfaces().FirstOrDefault(i => i.Name == $"I{type.Name}");
            if (iface != null) services.AddScoped(iface, type);
        }

        return services;
    }
}
