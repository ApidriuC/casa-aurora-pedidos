using Pedidos.Domain.Entidades;

namespace Pedidos.Application.Interfaces;

public record PaginaPedidos(IReadOnlyList<Pedido> Items, int Total, long ValorCatalogo, long Ganancia, long ValorAPagar);

public interface IPedidoRepositorio
{
    Task<Asesora?> ObtenerAsesoraAsync(string codigo, CancellationToken ct);
    Task<Pedido?> BuscarPorClaveAsync(string zona, string clave, CancellationToken ct);
    Task<long> ComisionableEnAppAsync(string asesora, string campana, CancellationToken ct);
    Task RegistrarAsync(Pedido pedido, Asesora asesora, CancellationToken ct);
    Task<PaginaPedidos> ListarAsync(string zona, string campana, int pagina, int tamano, CancellationToken ct);
    void Descartar();
}

public class ConflictoConcurrenciaException : Exception;
