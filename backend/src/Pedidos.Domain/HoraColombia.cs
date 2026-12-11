namespace Pedidos.Domain;

public static class HoraColombia
{
    public static readonly TimeSpan Desfase = TimeSpan.FromHours(-5);

    public static DateTime AUtc(int anio, int mes, int dia, int hora = 0, int minuto = 0) =>
        new DateTimeOffset(anio, mes, dia, hora, minuto, 0, Desfase).UtcDateTime;

    public static DateTimeOffset DesdeUtc(DateTime utc) =>
        new DateTimeOffset(DateTime.SpecifyKind(utc, DateTimeKind.Utc)).ToOffset(Desfase);
}
