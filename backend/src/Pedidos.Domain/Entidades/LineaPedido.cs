namespace Pedidos.Domain.Entidades;

public record LineaPedido(string Producto, int Cantidad, long PrecioCatalogo, bool Comisionable)
{
    public long Valor => PrecioCatalogo * Cantidad;
}
