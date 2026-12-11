using Microsoft.EntityFrameworkCore;
using Pedidos.Application.Interfaces;
using Pedidos.Domain.Entidades;

namespace Pedidos.Infrastructure.Persistencia;

public class PedidoRepositorio(PedidosDbContext db) : IPedidoRepositorio
{
    // SQLite admite un solo escritor: encolar aquí evita esperas por bloqueo de la base. En SQL Server no hace falta.
    private static readonly SemaphoreSlim Escritura = new(1, 1);

    public Task<Asesora?> ObtenerAsesoraAsync(string codigo, CancellationToken ct) =>
        db.Asesoras.FirstOrDefaultAsync(a => a.Codigo == codigo, ct);

    public Task<Pedido?> BuscarPorClaveAsync(string zona, string clave, CancellationToken ct) =>
        db.Pedidos.AsNoTracking().FirstOrDefaultAsync(p => p.Zona == zona && p.ClaveIdempotencia == clave, ct);

    public async Task<long> ComisionableEnAppAsync(string asesora, string campana, CancellationToken ct) =>
        await db.Pedidos.Where(p => p.Asesora == asesora && p.Campana == campana).SumAsync(p => (long?)p.ValorComisionable, ct) ?? 0;

    public async Task RegistrarAsync(Pedido pedido, Asesora asesora, CancellationToken ct)
    {
        db.Pedidos.Add(pedido);
        await Escritura.WaitAsync(ct);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            throw new ConflictoConcurrenciaException();
        }
        finally
        {
            Escritura.Release();
        }
    }

    public async Task<PaginaPedidos> ListarAsync(string zona, string campana, int pagina, int tamano, CancellationToken ct)
    {
        var consulta = db.Pedidos.AsNoTracking().Where(p => p.Zona == zona && p.Campana == campana);

        var totales = await consulta.GroupBy(_ => 1).Select(g => new
        {
            Total = g.Count(),
            Catalogo = g.Sum(p => p.ValorComisionable + p.ValorNoComisionable),
            Ganancia = g.Sum(p => p.Ganancia),
            Pagar = g.Sum(p => p.ValorAPagar)
        }).FirstOrDefaultAsync(ct);

        var items = await consulta.OrderByDescending(p => p.FechaHoraUtc).ThenByDescending(p => p.Id)
            .Skip((pagina - 1) * tamano).Take(tamano).ToListAsync(ct);

        return new PaginaPedidos(items, totales?.Total ?? 0, totales?.Catalogo ?? 0, totales?.Ganancia ?? 0, totales?.Pagar ?? 0);
    }

    public void Descartar() => db.ChangeTracker.Clear();
}
