namespace Pedidos.Domain.Entidades;

public class Asesora
{
    public string Codigo { get; private set; } = default!;
    public string Zona { get; private set; } = default!;
    public long CupoCredito { get; private set; }
    public long Deuda { get; private set; }
    public string CampanaOtrosCanales { get; private set; } = default!;
    public long ComisionableOtrosCanales { get; private set; }
    public int Version { get; private set; }

    private Asesora() { }

    public Asesora(string codigo, string zona, long cupo, long deuda, string campanaOtrosCanales, long comisionableOtrosCanales)
    {
        Codigo = codigo;
        Zona = zona;
        CupoCredito = cupo;
        Deuda = deuda;
        CampanaOtrosCanales = campanaOtrosCanales;
        ComisionableOtrosCanales = comisionableOtrosCanales;
    }

    public long OtrosCanales(string campana) => campana == CampanaOtrosCanales ? ComisionableOtrosCanales : 0;

    public bool TieneCupoPara(long valorAPagar) => Deuda + valorAPagar <= CupoCredito;

    public void CargarDeuda(long valorAPagar)
    {
        Deuda += valorAPagar;
        Version++;
    }
}
