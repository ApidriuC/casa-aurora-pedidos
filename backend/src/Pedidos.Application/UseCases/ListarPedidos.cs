using Pedidos.Application.Dtos;
using Pedidos.Application.Interfaces;
using Pedidos.Domain;

namespace Pedidos.Application.UseCases;

public class ListarPedidos(IPedidoRepositorio repositorio, TimeProvider reloj)
{
    public const int TamanoMaximo = 50;

    public static List<ErrorCampo> Validar(string? campana, int pagina, int tamano)
    {
        var errores = new List<ErrorCampo>();
        if (string.IsNullOrWhiteSpace(campana) || !System.Text.RegularExpressions.Regex.IsMatch(campana, @"^C-\d{1,3}$"))
            errores.Add(new("campana", "Indica la campaña con el formato C-17."));
        if (pagina < 1) errores.Add(new("pagina", "La página empieza en 1."));
        if (tamano is < 1 or > TamanoMaximo) errores.Add(new("tamano", $"El tamaño va de 1 a {TamanoMaximo}."));
        return errores;
    }

    public async Task<ListaPedidosDto> EjecutarAsync(Sesion sesion, string campana, int pagina, int tamano, CancellationToken ct)
    {
        var resultado = await repositorio.ListarAsync(sesion.Zona, campana, pagina, tamano, ct);
        return new ListaPedidosDto(
            resultado.Items.Select(PedidoDto.Desde).ToList(), pagina, tamano, resultado.Total,
            resultado.ValorCatalogo, resultado.Ganancia, resultado.ValorAPagar,
            HoraColombia.DesdeUtc(reloj.GetUtcNow().UtcDateTime));
    }
}
