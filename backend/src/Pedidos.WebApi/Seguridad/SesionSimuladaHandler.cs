using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;
using Pedidos.Application.Interfaces;

namespace Pedidos.WebApi.Seguridad;

public class SesionesSimuladas : Dictionary<string, Sesion>;

public class SesionSimuladaHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder, SesionesSimuladas sesiones)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    public const string Esquema = "SesionSimulada";

    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var cabecera = Request.Headers.Authorization.ToString();
        if (!cabecera.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            return Task.FromResult(AuthenticateResult.NoResult());

        if (!sesiones.TryGetValue(cabecera["Bearer ".Length..].Trim(), out var sesion))
            return Task.FromResult(AuthenticateResult.Fail("Token inválido"));

        var identidad = new ClaimsIdentity(
        [
            new Claim(ClaimTypes.NameIdentifier, sesion.Usuario),
            new Claim(ClaimTypes.Role, sesion.Rol),
            new Claim("zona", sesion.Zona)
        ], Esquema);
        return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identidad), Esquema)));
    }
}

public static class SesionExtensions
{
    public static Sesion Sesion(this ClaimsPrincipal u) => new(
        u.FindFirstValue(ClaimTypes.NameIdentifier)!, u.FindFirstValue(ClaimTypes.Role)!, u.FindFirstValue("zona")!);
}
