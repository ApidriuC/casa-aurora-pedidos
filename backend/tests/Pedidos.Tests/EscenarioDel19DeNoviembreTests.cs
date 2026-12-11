using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using static Pedidos.Tests.Http;

namespace Pedidos.Tests;

public class EscenarioDel19DeNoviembreTests : IDisposable
{
    private readonly ApiFactory _api = new();
    public void Dispose() => _api.Dispose();

    [Fact]
    public async Task Las_siete_solicitudes_en_orden_liquidan_ganancia_cupo_e_idempotencia()
    {
        var lider = _api.Cliente(ApiFactory.Lider);
        var claveS1 = Guid.NewGuid().ToString();
        var s1 = Pedido("AS-50211", ("10452", 2), ("30777", 1), ("90001", 1));

        _api.Reloj.Fijar(11, 19, 8, 5);
        var r1 = await Creado(lider.Registrar(s1, claveS1));
        r1.Should().BeEquivalentTo(new { campana = "C-17", zona = "LZ-0331", valor_comisionable = 428_800L, valor_no_comisionable = 6_000L, porcentaje_ganancia = 30, ganancia = 128_640L, valor_a_pagar = 306_160L });

        _api.Reloj.Fijar(11, 19, 8, 20);
        var r2 = await Creado(lider.Registrar(Pedido("AS-50388", ("41120", 3), ("20318", 3), ("90015", 1))));
        r2.Should().BeEquivalentTo(new { valor_comisionable = 172_050L, porcentaje_ganancia = 25, ganancia = 43_013L, valor_a_pagar = 138_537L },
            "43.012,5 se redondea hacia arriba");

        _api.Reloj.Fijar(11, 19, 8, 35);
        var r3 = await Creado(lider.Registrar(Pedido("AS-51007", ("10452", 1), ("41120", 2), ("90001", 1))));
        r3.Should().BeEquivalentTo(new { valor_comisionable = 139_700L, porcentaje_ganancia = 25, ganancia = 34_925L, valor_a_pagar = 110_775L });

        _api.Reloj.Fijar(11, 19, 8, 50);
        var r4 = await Creado(lider.Registrar(Pedido("AS-51240", ("30777", 1), ("41120", 3), ("20318", 2), ("90015", 1))));
        r4.Should().BeEquivalentTo(new { valor_comisionable = 388_600L, porcentaje_ganancia = 30, ganancia = 116_580L, valor_a_pagar = 281_520L });

        _api.Reloj.Fijar(11, 19, 9, 10);
        var r5 = await Creado(lider.Registrar(Pedido("AS-50211", ("30777", 1))));
        r5.Should().BeEquivalentTo(new { valor_comisionable = 249_000L, porcentaje_ganancia = 35, ganancia = 87_150L, valor_a_pagar = 161_850L },
            "el acumulado 1.547.800 pasa al tramo de 35 % y S1 no se reliquida");

        _api.Reloj.Fijar(11, 19, 9, 25);
        var r6 = await lider.Registrar(Pedido("AS-51007", ("20318", 1), ("41120", 1)));
        r6.StatusCode.Should().Be(HttpStatusCode.Conflict, "565.775 + 43.012 = 608.787 supera el cupo de 600.000");
        var error6 = await r6.Content.ReadFromJsonAsync<CodigoRespuesta>();
        error6!.codigo.Should().Be("CUPO_INSUFICIENTE");
        error6.mensaje.Should().NotContainAny("600", "565", "608");

        _api.Reloj.Fijar(11, 19, 9, 40);
        var r7 = await Creado(lider.Registrar(s1, claveS1));
        r7.Should().BeEquivalentTo(r1, "el reenvío devuelve la respuesta original");

        var deudas = _api.ConDb(db => db.Asesoras.AsNoTracking().ToDictionary(a => a.Codigo, a => a.Deuda));
        deudas["AS-50211"].Should().Be(380_000 + 306_160 + 161_850);
        deudas["AS-50388"].Should().Be(138_537);
        deudas["AS-51007"].Should().Be(455_000 + 110_775);
        deudas["AS-51240"].Should().Be(1_000_000 + 281_520);

        var lista = await lider.GetFromJsonAsync<ListaRespuesta>("/api/v1/pedidos?campana=C-17&pagina=1&tamano=50");
        lista!.total.Should().Be(7, "2 pedidos previos de C-17 + S1 a S5; los del 8 de noviembre son de C-16");
        lista.items.Should().HaveCount(7).And.OnlyContain(p => p.campana == "C-17");
        lista.valor_catalogo.Should().Be(1_779_150);
        lista.ganancia.Should().Be(521_308);
        lista.valor_a_pagar.Should().Be(1_257_842);
        lista.items[0].id.Should().Be(r5.id, "se listan del más reciente al más antiguo");
    }

    private static async Task<PedidoRespuesta> Creado(Task<HttpResponseMessage> llamada)
    {
        var r = await llamada;
        r.StatusCode.Should().Be(HttpStatusCode.Created, await r.Content.ReadAsStringAsync());
        return (await r.Content.ReadFromJsonAsync<PedidoRespuesta>())!;
    }
}
