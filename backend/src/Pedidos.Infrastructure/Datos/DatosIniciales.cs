using Microsoft.EntityFrameworkCore;
using Pedidos.Application.Interfaces;
using Pedidos.Domain;
using Pedidos.Domain.Entidades;
using Pedidos.Infrastructure.Persistencia;

namespace Pedidos.Infrastructure.Datos;

public class CampanasEnMemoria : ICampanas
{
    public static readonly Campana C16 = new("C-16", HoraColombia.AUtc(2026, 10, 19), HoraColombia.AUtc(2026, 11, 9),
        new EscalaGanancia([new(500_000, 25), new(long.MaxValue, 30)]), new Dictionary<string, ProductoCatalogo>());

    public static readonly Campana C17 = new("C-17", HoraColombia.AUtc(2026, 11, 9), HoraColombia.AUtc(2026, 11, 30),
        new EscalaGanancia([new(500_000, 25), new(1_500_000, 30), new(long.MaxValue, 35)]),
        new ProductoCatalogo[]
        {
            new("10452", "Perfume Brisa 50 ml", 89_900, true),
            new("20318", "Crema corporal Avena 400 ml", 32_450, true),
            new("30777", "Set de ollas antiadherentes 5 piezas", 249_000, true),
            new("41120", "Labial mate Coral", 24_900, true),
            new("90001", "Catálogo C-18 (ayuda de venta)", 6_000, false),
            new("90015", "Bolsas de entrega x 20 (ayuda de venta)", 9_500, false),
        }.ToDictionary(p => p.Codigo));

    private static readonly Campana[] Todas = [C16, C17];

    public Campana? VigenteEn(DateTime instanteUtc) => Todas.FirstOrDefault(c => c.EstaVigente(instanteUtc));
}

public static class DatosIniciales
{
    public static async Task PrepararAsync(PedidosDbContext db)
    {
        await db.Database.EnsureCreatedAsync();
        await db.Database.ExecuteSqlRawAsync("PRAGMA journal_mode=WAL;");
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TRIGGER IF NOT EXISTS pedidos_inmutables_update BEFORE UPDATE ON Pedidos
            BEGIN SELECT RAISE(ABORT, 'Un pedido registrado es inmutable'); END;
            CREATE TRIGGER IF NOT EXISTS pedidos_inmutables_delete BEFORE DELETE ON Pedidos
            BEGIN SELECT RAISE(ABORT, 'Un pedido registrado es inmutable'); END;
            """);

        if (await db.Asesoras.AnyAsync()) return;

        db.Asesoras.AddRange(
            new Asesora("AS-50211", "LZ-0331", 2_500_000, 380_000, "C-17", 720_000),
            new Asesora("AS-50388", "LZ-0331", 800_000, 0, "C-17", 0),
            new Asesora("AS-51007", "LZ-0331", 600_000, 455_000, "C-17", 0),
            new Asesora("AS-51240", "LZ-0331", 3_000_000, 1_000_000, "C-17", 600_000),
            new Asesora("AS-52996", "LZ-0412", 1_500_000, 0, "C-17", 0));

        db.Pedidos.AddRange(
            Pedido.Historico("P-0000000001", "C-16", "LZ-0331", "AS-50211", 310_000, 6_000, 77_500, HoraColombia.AUtc(2026, 11, 8, 22, 40)),
            Pedido.Historico("P-0000000002", "C-16", "LZ-0331", "AS-51240", 480_000, 9_500, 144_000, HoraColombia.AUtc(2026, 11, 8, 23, 20)),
            Pedido.Historico("P-0000000003", "C-17", "LZ-0331", "AS-50211", 150_000, 0, 45_000, HoraColombia.AUtc(2026, 11, 12, 10, 5)),
            Pedido.Historico("P-0000000004", "C-17", "LZ-0331", "AS-51240", 220_000, 0, 66_000, HoraColombia.AUtc(2026, 11, 15, 18, 30)));

        await db.SaveChangesAsync();
    }
}
