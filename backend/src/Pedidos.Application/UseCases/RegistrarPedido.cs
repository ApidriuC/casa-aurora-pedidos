using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using FluentValidation;
using Pedidos.Application.Dtos;
using Pedidos.Application.Interfaces;
using Pedidos.Domain.Entidades;

namespace Pedidos.Application.UseCases;

public enum ResultadoRegistro { Creado, Repetido, Invalido, AsesoraNoEncontrada, CupoInsuficiente, ClaveReutilizada, SinCampanaVigente, Ocupado }

public record RespuestaRegistro(ResultadoRegistro Resultado, PedidoDto? Pedido = null, IReadOnlyList<ErrorCampo>? Errores = null);

public class RegistrarPedido(IPedidoRepositorio repositorio, ICampanas campanas, TimeProvider reloj, IValidator<RegistrarPedidoSolicitud> validador)
{
    private const int MaxIntentos = 10;
    public static readonly TimeSpan VigenciaClave = TimeSpan.FromHours(24);

    public async Task<RespuestaRegistro> EjecutarAsync(Sesion sesion, string clave, RegistrarPedidoSolicitud solicitud, CancellationToken ct)
    {
        var validacion = await validador.ValidateAsync(solicitud, ct);
        if (!validacion.IsValid)
            return Invalido(validacion.Errors.Select(e => new ErrorCampo(e.PropertyName, e.ErrorMessage)));

        var huella = Huella(solicitud);

        for (var intento = 1; ; intento++)
        {
            var ahora = reloj.GetUtcNow().UtcDateTime;

            var previo = await repositorio.BuscarPorClaveAsync(sesion.Zona, clave, ct);
            if (previo is not null)
            {
                if (previo.HuellaSolicitud != huella || ahora - previo.FechaHoraUtc > VigenciaClave)
                    return new(ResultadoRegistro.ClaveReutilizada);
                return new(ResultadoRegistro.Repetido, PedidoDto.Desde(previo));
            }

            var campana = campanas.VigenteEn(ahora);
            if (campana is null) return new(ResultadoRegistro.SinCampanaVigente);

            var lineas = new List<LineaPedido>();
            var errores = new List<ErrorCampo>();
            for (var i = 0; i < solicitud.Lineas!.Count; i++)
            {
                var l = solicitud.Lineas[i];
                if (campana.Catalogo.TryGetValue(l.Producto!.Trim(), out var producto))
                    lineas.Add(new LineaPedido(producto.Codigo, l.Cantidad, producto.Precio, producto.Comisionable));
                else
                    errores.Add(new ErrorCampo($"lineas[{i}].producto", $"El producto {l.Producto} no está en el catálogo de {campana.Codigo}."));
            }
            if (errores.Count > 0) return Invalido(errores);

            var asesora = await repositorio.ObtenerAsesoraAsync(solicitud.Asesora!, ct);
            if (asesora is null || asesora.Zona != sesion.Zona) return new(ResultadoRegistro.AsesoraNoEncontrada);

            var acumuladoPrevio = asesora.OtrosCanales(campana.Codigo)
                + await repositorio.ComisionableEnAppAsync(asesora.Codigo, campana.Codigo, ct);
            var pedido = Pedido.Liquidar(campana.Codigo, sesion.Zona, asesora.Codigo, lineas, acumuladoPrevio,
                campana.Escala, ahora, clave, huella);

            if (!asesora.TieneCupoPara(pedido.ValorAPagar)) return new(ResultadoRegistro.CupoInsuficiente);

            asesora.CargarDeuda(pedido.ValorAPagar);
            try
            {
                await repositorio.RegistrarAsync(pedido, asesora, ct);
                return new(ResultadoRegistro.Creado, PedidoDto.Desde(pedido));
            }
            catch (ConflictoConcurrenciaException)
            {
                // Otro pedido de la misma asesora (o la misma clave) se registró primero: se vuelve a liquidar con datos frescos.
                repositorio.Descartar();
                if (intento == MaxIntentos) return new(ResultadoRegistro.Ocupado);
                await Task.Delay(Random.Shared.Next(5, 30), ct);
            }
        }
    }

    private static RespuestaRegistro Invalido(IEnumerable<ErrorCampo> errores) =>
        new(ResultadoRegistro.Invalido, Errores: errores.ToList());

    private static string Huella(RegistrarPedidoSolicitud s)
    {
        var normalizada = JsonSerializer.Serialize(new { s.Asesora, Lineas = s.Lineas!.Select(l => new { Producto = l.Producto!.Trim(), l.Cantidad }) });
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(normalizada)));
    }
}
