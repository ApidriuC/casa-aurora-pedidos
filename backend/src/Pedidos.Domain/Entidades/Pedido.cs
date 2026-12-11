namespace Pedidos.Domain.Entidades;

public class Pedido
{
    public string Id { get; private set; } = default!;
    public string Campana { get; private set; } = default!;
    public string Zona { get; private set; } = default!;
    public string Asesora { get; private set; } = default!;
    public IReadOnlyList<LineaPedido> Lineas { get; private set; } = [];
    public long ValorComisionable { get; private set; }
    public long ValorNoComisionable { get; private set; }
    public int PorcentajeGanancia { get; private set; }
    public long Ganancia { get; private set; }
    public long ValorAPagar { get; private set; }
    public DateTime FechaHoraUtc { get; private set; }
    public string? ClaveIdempotencia { get; private set; }
    public string? HuellaSolicitud { get; private set; }

    private Pedido() { }

    public static Pedido Liquidar(string campana, string zona, string asesora, IReadOnlyList<LineaPedido> lineas,
        long acumuladoPrevio, EscalaGanancia escala, DateTime fechaHoraUtc, string? clave = null, string? huella = null)
    {
        var comisionable = lineas.Where(l => l.Comisionable).Sum(l => l.Valor);
        var noComisionable = lineas.Where(l => !l.Comisionable).Sum(l => l.Valor);
        var porcentaje = escala.PorcentajePara(acumuladoPrevio + comisionable);
        var ganancia = (long)Math.Round(comisionable * porcentaje / 100m, MidpointRounding.AwayFromZero);

        return new Pedido
        {
            Id = $"P-{Guid.NewGuid():N}"[..14].ToUpperInvariant(),
            Campana = campana,
            Zona = zona,
            Asesora = asesora,
            Lineas = lineas,
            ValorComisionable = comisionable,
            ValorNoComisionable = noComisionable,
            PorcentajeGanancia = porcentaje,
            Ganancia = ganancia,
            ValorAPagar = comisionable + noComisionable - ganancia,
            FechaHoraUtc = fechaHoraUtc,
            ClaveIdempotencia = clave,
            HuellaSolicitud = huella
        };
    }

    public static Pedido Historico(string id, string campana, string zona, string asesora, long comisionable,
        long noComisionable, long ganancia, DateTime fechaHoraUtc) => new()
    {
        Id = id,
        Campana = campana,
        Zona = zona,
        Asesora = asesora,
        ValorComisionable = comisionable,
        ValorNoComisionable = noComisionable,
        PorcentajeGanancia = comisionable == 0 ? 0 : (int)Math.Round(ganancia * 100m / comisionable),
        Ganancia = ganancia,
        ValorAPagar = comisionable + noComisionable - ganancia,
        FechaHoraUtc = fechaHoraUtc
    };
}
