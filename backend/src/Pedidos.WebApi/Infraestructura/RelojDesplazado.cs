namespace Pedidos.WebApi.Infraestructura;

// Permite operar localmente como si fuera otra fecha (p. ej. dentro de C-17) sin detener el paso del tiempo.
public class RelojDesplazado(DateTimeOffset inicioSimulado) : TimeProvider
{
    private readonly TimeSpan _desfase = inicioSimulado - DateTimeOffset.UtcNow;

    public override DateTimeOffset GetUtcNow() => DateTimeOffset.UtcNow + _desfase;
}
