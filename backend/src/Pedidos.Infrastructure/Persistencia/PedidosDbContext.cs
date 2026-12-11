using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Pedidos.Domain.Entidades;

namespace Pedidos.Infrastructure.Persistencia;

public class PedidosDbContext(DbContextOptions<PedidosDbContext> options) : DbContext(options)
{
    public DbSet<Asesora> Asesoras => Set<Asesora>();
    public DbSet<Pedido> Pedidos => Set<Pedido>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Asesora>(e =>
        {
            e.HasKey(a => a.Codigo);
            e.Property(a => a.Codigo).HasMaxLength(8);
            e.Property(a => a.Zona).HasMaxLength(7);
            e.Property(a => a.Version).IsConcurrencyToken();
        });

        b.Entity<Pedido>(e =>
        {
            e.HasKey(p => p.Id);
            e.Property(p => p.Lineas).HasConversion(
                    v => JsonSerializer.Serialize(v, (JsonSerializerOptions?)null),
                    v => JsonSerializer.Deserialize<List<LineaPedido>>(v, (JsonSerializerOptions?)null) ?? new List<LineaPedido>(),
                    new ValueComparer<IReadOnlyList<LineaPedido>>((a, c) => a!.SequenceEqual(c!), v => v.Count, v => v.ToList()));
            e.HasIndex(p => new { p.Zona, p.Campana, p.FechaHoraUtc });
            e.HasIndex(p => new { p.Asesora, p.Campana });
            e.HasIndex(p => new { p.Zona, p.ClaveIdempotencia }).IsUnique().HasFilter("ClaveIdempotencia IS NOT NULL");
            e.HasOne<Asesora>().WithMany().HasForeignKey(p => p.Asesora);
        });
    }
}
