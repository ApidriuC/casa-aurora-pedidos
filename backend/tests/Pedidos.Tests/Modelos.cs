namespace Pedidos.Tests;

public record LineaRespuesta(string producto, int cantidad, long precio_catalogo, bool comisionable);
public record PedidoRespuesta(string id, string campana, string zona, string asesora, List<LineaRespuesta> lineas,
    long valor_comisionable, long valor_no_comisionable, int porcentaje_ganancia, long ganancia, long valor_a_pagar, DateTimeOffset fecha_hora);
public record ListaRespuesta(List<PedidoRespuesta> items, int pagina, int tamano, int total,
    long valor_catalogo, long ganancia, long valor_a_pagar, DateTimeOffset calculado_en);
public record ErrorRespuesta(string campo, string mensaje);
public record ErroresRespuesta(List<ErrorRespuesta> errores);
public record CodigoRespuesta(string codigo, string mensaje);
