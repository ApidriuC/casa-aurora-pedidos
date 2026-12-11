namespace Pedidos.Domain.Entidades;

public record ProductoCatalogo(string Codigo, string Descripcion, long Precio, bool Comisionable);

public record Campana(string Codigo, DateTime InicioUtc, DateTime FinUtc, EscalaGanancia Escala,
    IReadOnlyDictionary<string, ProductoCatalogo> Catalogo)
{
    public bool EstaVigente(DateTime instanteUtc) => instanteUtc >= InicioUtc && instanteUtc < FinUtc;
}
