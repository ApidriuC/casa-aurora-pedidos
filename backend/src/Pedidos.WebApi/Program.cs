using System.Security.Claims;
using System.Text.Json;
using System.Threading.RateLimiting;
using FluentValidation;
using Microsoft.AspNetCore.Authentication;
using Microsoft.EntityFrameworkCore;
using Pedidos.Application.Interfaces;
using Pedidos.Application.UseCases;
using Pedidos.Application.Validators;
using Pedidos.Infrastructure.Datos;
using Pedidos.Infrastructure.Persistencia;
using Pedidos.WebApi.Endpoints;
using Pedidos.WebApi.Infraestructura;
using Pedidos.WebApi.Seguridad;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;

builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower);

builder.Services.AddDbContext<PedidosDbContext>(o => o.UseSqlite(config.GetConnectionString("Pedidos")));
builder.Services.AddScoped<IPedidoRepositorio, PedidoRepositorio>();
builder.Services.AddSingleton<ICampanas, CampanasEnMemoria>();
builder.Services.AddValidatorsFromAssemblyContaining<RegistrarPedidoValidator>();
builder.Services.AddScoped<RegistrarPedido>();
builder.Services.AddScoped<ListarPedidos>();

var inicioSimulado = config.GetValue<DateTimeOffset?>("Reloj:InicioSimulado");
builder.Services.AddSingleton<TimeProvider>(inicioSimulado is null ? TimeProvider.System : new RelojDesplazado(inicioSimulado.Value));

builder.Services.AddSingleton(config.GetSection("SesionesSimuladas").Get<SesionesSimuladas>() ?? new SesionesSimuladas());
builder.Services.AddAuthentication(SesionSimuladaHandler.Esquema)
    .AddScheme<AuthenticationSchemeOptions, SesionSimuladaHandler>(SesionSimuladaHandler.Esquema, null);
builder.Services.AddAuthorization();

var limitePorMinuto = config.GetValue("LimitePorMinutoPorUsuario", 30);
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("por-usuario", http => RateLimitPartition.GetFixedWindowLimiter(
        http.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "anonimo",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = limitePorMinuto, Window = TimeSpan.FromMinutes(1) }));
});

var origenes = config.GetSection("OrigenesPermitidos").Get<string[]>() ?? [];
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins(origenes)
    .WithHeaders("Authorization", "Content-Type", "Idempotency-Key").WithMethods("GET", "POST")));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
    await DatosIniciales.PrepararAsync(scope.ServiceProvider.GetRequiredService<PedidosDbContext>());

app.Use(async (http, next) =>
{
    http.Response.Headers.CacheControl = "no-store";
    http.Response.Headers["X-Content-Type-Options"] = "nosniff";
    await next();
});
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.MapPedidos();

app.Run();

public partial class Program;
