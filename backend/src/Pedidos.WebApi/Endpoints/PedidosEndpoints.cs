using System.Text.Json;
using Pedidos.Application.Dtos;
using Pedidos.Application.Interfaces;
using Pedidos.Application.UseCases;
using Pedidos.WebApi.Seguridad;

namespace Pedidos.WebApi.Endpoints;

public static class PedidosEndpoints
{
    public static void MapPedidos(this IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/api/v1/pedidos").RequireAuthorization().RequireRateLimiting("por-usuario");

        grupo.MapPost("", Registrar).RequireAuthorization(p => p.RequireRole(Roles.LiderZona));
        grupo.MapGet("", Listar);
    }

    private static async Task<IResult> Registrar(HttpContext http, RegistrarPedido casoDeUso, CancellationToken ct)
    {
        var clave = http.Request.Headers["Idempotency-Key"].ToString();
        if (!Guid.TryParse(clave, out var guid))
            return Errores(new ErrorCampo("Idempotency-Key", "La cabecera Idempotency-Key es obligatoria y debe ser un UUID."));

        RegistrarPedidoSolicitud? solicitud;
        try
        {
            solicitud = await http.Request.ReadFromJsonAsync<RegistrarPedidoSolicitud>(ct);
        }
        catch (JsonException)
        {
            return Errores(new ErrorCampo("cuerpo", "El cuerpo no es un pedido válido: revisa que las cantidades sean números enteros."));
        }
        if (solicitud is null) return Errores(new ErrorCampo("cuerpo", "El cuerpo es obligatorio."));

        var r = await casoDeUso.EjecutarAsync(http.User.Sesion(), guid.ToString(), solicitud, ct);
        return r.Resultado switch
        {
            ResultadoRegistro.Creado or ResultadoRegistro.Repetido => Results.Created($"/api/v1/pedidos/{r.Pedido!.Id}", r.Pedido),
            ResultadoRegistro.Invalido => Results.BadRequest(new { errores = r.Errores }),
            ResultadoRegistro.AsesoraNoEncontrada => Results.NotFound(new { codigo = "ASESORA_NO_ENCONTRADA", mensaje = "La asesora no existe o no pertenece a tu zona." }),
            ResultadoRegistro.CupoInsuficiente => Results.Conflict(new { codigo = "CUPO_INSUFICIENTE", mensaje = "La asesora no tiene cupo suficiente para este pedido. Puede reducirlo o comunicarse con la empresa." }),
            ResultadoRegistro.ClaveReutilizada => Results.UnprocessableEntity(new { codigo = "CLAVE_REUTILIZADA", mensaje = "La clave de idempotencia ya se usó con otro pedido o venció." }),
            ResultadoRegistro.Ocupado => Ocupado(http),
            _ => Results.Conflict(new { codigo = "SIN_CAMPANA_VIGENTE", mensaje = "No hay una campaña vigente para registrar pedidos." })
        };
    }

    private static async Task<IResult> Listar(HttpContext http, ListarPedidos casoDeUso, string? campana, int? pagina, int? tamano, CancellationToken ct)
    {
        var errores = ListarPedidos.Validar(campana, pagina ?? 1, tamano ?? ListarPedidos.TamanoMaximo);
        if (errores.Count > 0) return Results.BadRequest(new { errores });
        return Results.Ok(await casoDeUso.EjecutarAsync(http.User.Sesion(), campana!, pagina ?? 1, tamano ?? ListarPedidos.TamanoMaximo, ct));
    }

    private static IResult Ocupado(HttpContext http)
    {
        http.Response.Headers.RetryAfter = "1";
        return Results.Json(new { codigo = "REINTENTAR", mensaje = "Hay otros pedidos de la asesora en proceso. Reintenta con la misma clave." },
            statusCode: StatusCodes.Status503ServiceUnavailable);
    }

    private static IResult Errores(params ErrorCampo[] errores) => Results.BadRequest(new { errores });
}
