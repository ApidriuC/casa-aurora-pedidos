namespace Pedidos.Domain.Entidades;

public record TramoGanancia(long HastaAcumulado, int Porcentaje);

public record EscalaGanancia(IReadOnlyList<TramoGanancia> Tramos)
{
    public int PorcentajePara(long acumulado) =>
        Tramos.OrderBy(t => t.HastaAcumulado).First(t => acumulado <= t.HastaAcumulado).Porcentaje;
}
