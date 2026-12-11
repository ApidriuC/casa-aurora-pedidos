using System.Text.Json.Serialization;
using Pedidos.Domain;
using Pedidos.Domain.Entidades;

namespace Pedidos.Application.Dtos;

public record LineaSolicitud(string? Producto, int Cantidad);

public record RegistrarPedidoSolicitud(string? Asesora, List<LineaSolicitud>? Lineas);

public record ErrorCampo(string Campo, string Mensaje);

public record LineaDto(string Producto, int Cantidad, long PrecioCatalogo, bool Comisionable);

public record PedidoDto(
    string Id, string Campana, string Zona, string Asesora, IReadOnlyList<LineaDto> Lineas,
    long ValorComisionable, long ValorNoComisionable, int PorcentajeGanancia, long Ganancia,
    long ValorAPagar, DateTimeOffset FechaHora)
{
    public static PedidoDto Desde(Pedido p) => new(
        p.Id, p.Campana, p.Zona, p.Asesora,
        p.Lineas.Select(l => new LineaDto(l.Producto, l.Cantidad, l.PrecioCatalogo, l.Comisionable)).ToList(),
        p.ValorComisionable, p.ValorNoComisionable, p.PorcentajeGanancia, p.Ganancia, p.ValorAPagar,
        HoraColombia.DesdeUtc(p.FechaHoraUtc));
}

public record ListaPedidosDto(
    IReadOnlyList<PedidoDto> Items, int Pagina, int Tamano, int Total,
    long ValorCatalogo, long Ganancia, long ValorAPagar, DateTimeOffset CalculadoEn);
