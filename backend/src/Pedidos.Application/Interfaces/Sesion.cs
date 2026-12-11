namespace Pedidos.Application.Interfaces;

public static class Roles
{
    public const string LiderZona = "LIDER_ZONA";
    public const string GerenteRegional = "GERENTE_REGIONAL";
}

public record Sesion(string Usuario, string Rol, string Zona);
