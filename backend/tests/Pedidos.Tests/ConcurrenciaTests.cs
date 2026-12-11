using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using static Pedidos.Tests.Http;

namespace Pedidos.Tests;

public class ConcurrenciaTests : IDisposable
{
    private readonly ApiFactory _api = new();
    public void Dispose() => _api.Dispose();

    [Fact]
    public async Task Pedidos_simultaneos_de_una_asesora_no_pasan_el_cupo_ni_pierden_acumulado()
    {
        var lider = _api.Cliente(ApiFactory.Lider);
        var cuerpo = Pedido("AS-50388", ("41120", 3), ("20318", 3), ("90015", 1));

        var respuestas = await Task.WhenAll(Enumerable.Range(0, 12).Select(_ => lider.Registrar(cuerpo)));

        var creados = new List<PedidoRespuesta>();
        foreach (var r in respuestas.Where(r => r.StatusCode == HttpStatusCode.Created))
            creados.Add((await r.Content.ReadFromJsonAsync<PedidoRespuesta>())!);

        // Liquidados uno tras otro: 2 al 25 % (138.537) y 4 al 30 % (129.935) = 796.814; el séptimo pasaría de 800.000.
        creados.Should().HaveCount(6);
        creados.Count(p => p.porcentaje_ganancia == 25).Should().Be(2);
        respuestas.Count(r => r.StatusCode == HttpStatusCode.Conflict).Should().Be(6);
        _api.ConDb(db => db.Asesoras.AsNoTracking().Single(a => a.Codigo == "AS-50388").Deuda).Should().Be(796_814);
    }

    [Fact]
    public async Task Reenvios_simultaneos_con_la_misma_clave_registran_un_solo_pedido()
    {
        var lider = _api.Cliente(ApiFactory.Lider);
        var clave = Guid.NewGuid().ToString();
        var respuestas = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => lider.Registrar(Pedido("AS-51240", ("10452", 1)), clave)));

        respuestas.Should().OnlyContain(r => r.StatusCode == HttpStatusCode.Created);
        _api.ConDb(db => db.Pedidos.Count(p => p.ClaveIdempotencia == clave)).Should().Be(1);
    }
}
