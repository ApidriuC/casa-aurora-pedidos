using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using static Pedidos.Tests.Http;

namespace Pedidos.Tests;

public class BordesTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _api;
    private readonly HttpClient _lider;

    public BordesTests(ApiFactory api)
    {
        _api = api;
        _api.Reloj.Fijar(11, 19, 10, 0);
        _lider = api.Cliente(ApiFactory.Lider);
    }

    public static TheoryData<object, string> CuerposInvalidos => new()
    {
        { Pedido("50211", ("10452", 1)), "asesora" },
        { Pedido("AS-5021", ("10452", 1)), "asesora" },
        { new { asesora = "AS-50211", lineas = Array.Empty<object>() }, "lineas" },
        { Pedido("AS-50211", Enumerable.Repeat(("10452", 1), 31).ToArray()), "lineas" },
        { Pedido("AS-50211", ("10452", 1), ("41120", 0)), "lineas[1].cantidad" },
        { Pedido("AS-50211", ("10452", 25)), "lineas[0].cantidad" },
        { Pedido("AS-50211", ("10452", 1), ("", 1)), "lineas[1].producto" },
        { Pedido("AS-50211", ("10452", 1), ("99999", 1)), "lineas[1].producto" },
    };

    [Theory, MemberData(nameof(CuerposInvalidos))]
    public async Task Rechaza_con_400_indicando_el_campo(object cuerpo, string campo)
    {
        var r = await _lider.Registrar(cuerpo);
        r.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await r.Content.ReadFromJsonAsync<ErroresRespuesta>())!.errores.Should().Contain(e => e.campo == campo);
    }

    [Fact]
    public async Task Acepta_los_limites_validos_de_cantidad_y_lineas()
    {
        var r = await _lider.Registrar(Pedido("AS-52996", ("90001", 24)));
        r.StatusCode.Should().Be(HttpStatusCode.NotFound, "AS-52996 es de otra zona: el formato es válido");
        var treinta = await _lider.Registrar(Pedido("AS-50388", Enumerable.Repeat(("90001", 1), 30).ToArray()));
        treinta.StatusCode.Should().Be(HttpStatusCode.Created);
    }

    [Fact]
    public async Task Cantidad_no_entera_es_400()
    {
        var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/pedidos")
        {
            Content = new StringContent("""{"asesora":"AS-50211","lineas":[{"producto":"10452","cantidad":1.5}]}""", System.Text.Encoding.UTF8, "application/json")
        };
        req.Headers.Add("Idempotency-Key", Guid.NewGuid().ToString());
        (await _lider.SendAsync(req)).StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("no-es-uuid")]
    public async Task Exige_clave_de_idempotencia_uuid(string? clave)
    {
        var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/pedidos") { Content = JsonContent.Create(Pedido("AS-50211", ("10452", 1))) };
        if (clave is not null) req.Headers.Add("Idempotency-Key", clave);
        var r = await _lider.SendAsync(req);
        r.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await r.Content.ReadFromJsonAsync<ErroresRespuesta>())!.errores.Should().Contain(e => e.campo == "Idempotency-Key");
    }

    [Fact]
    public async Task Asesora_inexistente_y_de_otra_zona_responden_igual()
    {
        var otraZona = await _lider.Registrar(Pedido("AS-52996", ("10452", 1)));
        var inexistente = await _lider.Registrar(Pedido("AS-00000", ("10452", 1)));
        otraZona.StatusCode.Should().Be(HttpStatusCode.NotFound);
        inexistente.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await otraZona.Content.ReadAsStringAsync()).Should().Be(await inexistente.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task El_gerente_consulta_pero_no_registra()
    {
        var gerente = _api.Cliente(ApiFactory.Gerente);
        (await gerente.Registrar(Pedido("AS-50211", ("10452", 1)))).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await gerente.GetAsync("/api/v1/pedidos?campana=C-17")).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Sin_token_o_token_invalido_es_401()
    {
        (await _api.CreateClient().GetAsync("/api/v1/pedidos?campana=C-17")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await _api.Cliente("inventado").GetAsync("/api/v1/pedidos?campana=C-17")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Cada_lider_ve_solo_su_zona()
    {
        var otra = await _api.Cliente(ApiFactory.LiderOtraZona).GetFromJsonAsync<ListaRespuesta>("/api/v1/pedidos?campana=C-17");
        var propia = await _lider.GetFromJsonAsync<ListaRespuesta>("/api/v1/pedidos?campana=C-17");
        otra!.total.Should().Be(0, "LZ-0412 no tiene pedidos aunque LZ-0331 sí");
        propia!.items.Should().NotBeEmpty().And.OnlyContain(p => p.zona == "LZ-0331");
    }

    [Fact]
    public async Task Misma_clave_con_otro_cuerpo_es_422()
    {
        var clave = Guid.NewGuid().ToString();
        (await _lider.Registrar(Pedido("AS-50388", ("90001", 1)), clave)).StatusCode.Should().Be(HttpStatusCode.Created);
        (await _lider.Registrar(Pedido("AS-50388", ("90001", 2)), clave)).StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
    }

    [Fact]
    public async Task La_clave_vence_a_las_24_horas()
    {
        var clave = Guid.NewGuid().ToString();
        var cuerpo = Pedido("AS-50388", ("90015", 1));
        _api.Reloj.Fijar(11, 20, 10, 0);
        (await _lider.Registrar(cuerpo, clave)).StatusCode.Should().Be(HttpStatusCode.Created);
        _api.Reloj.Fijar(11, 21, 10, 0);
        (await _lider.Registrar(cuerpo, clave)).StatusCode.Should().Be(HttpStatusCode.Created);
        _api.Reloj.Fijar(11, 21, 10, 1);
        (await _lider.Registrar(cuerpo, clave)).StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
    }

    [Fact]
    public async Task El_pedido_entra_en_la_campana_vigente_al_recibirlo()
    {
        _api.Reloj.Fijar(11, 29, 23, 59, 59);
        var r = await _lider.Registrar(Pedido("AS-50388", ("90001", 1)));
        (await r.Content.ReadFromJsonAsync<PedidoRespuesta>())!.campana.Should().Be("C-17");

        _api.Reloj.Fijar(11, 30, 0, 0, 0);
        var fuera = await _lider.Registrar(Pedido("AS-50388", ("90001", 1)));
        fuera.StatusCode.Should().Be(HttpStatusCode.Conflict);
        (await fuera.Content.ReadFromJsonAsync<CodigoRespuesta>())!.codigo.Should().Be("SIN_CAMPANA_VIGENTE");
    }

    [Theory]
    [InlineData("campana=C-17&tamano=51", "tamano")]
    [InlineData("campana=C-17&tamano=0", "tamano")]
    [InlineData("campana=C-17&pagina=0", "pagina")]
    [InlineData("pagina=1", "campana")]
    public async Task Listado_valida_parametros(string query, string campo)
    {
        var r = await _lider.GetAsync($"/api/v1/pedidos?{query}");
        r.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await r.Content.ReadFromJsonAsync<ErroresRespuesta>())!.errores.Should().Contain(e => e.campo == campo);
    }

    [Fact]
    public async Task Listado_pagina_sin_cambiar_los_totales()
    {
        var p1 = await _lider.GetFromJsonAsync<ListaRespuesta>("/api/v1/pedidos?campana=C-17&pagina=1&tamano=1");
        var p2 = await _lider.GetFromJsonAsync<ListaRespuesta>("/api/v1/pedidos?campana=C-17&pagina=2&tamano=1");
        p1!.items.Should().ContainSingle();
        p2!.items.Should().ContainSingle().Which.id.Should().NotBe(p1.items[0].id);
        p2.total.Should().Be(p1.total);
        p2.ganancia.Should().Be(p1.ganancia);
    }

    [Fact]
    public async Task Las_respuestas_no_se_cachean_ni_exponen_cupo_o_deuda()
    {
        var r = await _lider.GetAsync("/api/v1/pedidos?campana=C-17");
        r.Headers.CacheControl!.NoStore.Should().BeTrue();
        (await r.Content.ReadAsStringAsync()).Should().NotContainAny("cupo", "deuda");
    }

    [Fact]
    public void Un_pedido_registrado_es_inmutable_en_la_base()
    {
        var actualizar = () => _api.ConDb(db => db.Database.ExecuteSqlRaw("UPDATE Pedidos SET Ganancia = 0"));
        var borrar = () => _api.ConDb(db => db.Database.ExecuteSqlRaw("DELETE FROM Pedidos"));
        actualizar.Should().Throw<Exception>().WithMessage("*inmutable*");
        borrar.Should().Throw<Exception>().WithMessage("*inmutable*");
    }
}
