using System.Diagnostics;
using System.Net;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Xunit.Abstractions;
using static Pedidos.Tests.Http;

namespace Pedidos.Tests;

[Trait("Categoria", "Rendimiento")]
public class RendimientoTests(ITestOutputHelper salida) : IDisposable
{
    private readonly ApiFactory _api = new();
    public void Dispose() => _api.Dispose();

    [Fact]
    public async Task Get_con_2_millones_de_pedidos_y_post_con_50_concurrentes()
    {
        var lider = _api.Cliente(ApiFactory.Lider);
        await lider.GetAsync("/api/v1/pedidos?campana=C-17");
        CargarVolumen();

        var tiemposGet = new List<double>();
        for (var i = 0; i < 300; i++)
        {
            var sw = Stopwatch.StartNew();
            var r = await lider.GetAsync($"/api/v1/pedidos?campana=C-{i % 16}&pagina={1 + i % 2}&tamano=50");
            sw.Stop();
            r.StatusCode.Should().Be(HttpStatusCode.OK);
            tiemposGet.Add(sw.Elapsed.TotalMilliseconds);
        }

        var tiemposPost = new List<double>();
        await Task.WhenAll(Enumerable.Range(0, 50).Select(async n =>
        {
            for (var i = 0; i < 10; i++)
            {
                var sw = Stopwatch.StartNew();
                var r = await lider.Registrar(Pedido($"AS-7{n:D4}", ("10452", 2), ("30777", 1), ("90001", 1)));
                sw.Stop();
                r.StatusCode.Should().Be(HttpStatusCode.Created);
                lock (tiemposPost) tiemposPost.Add(sw.Elapsed.TotalMilliseconds);
            }
        }));

        var p95Get = P95(tiemposGet);
        var p95Post = P95(tiemposPost);
        salida.WriteLine($"GET  /pedidos con 2.000.000 de pedidos: p95 = {p95Get:F1} ms ({tiemposGet.Count} solicitudes)");
        salida.WriteLine($"POST /pedidos con 50 concurrentes:     p95 = {p95Post:F1} ms ({tiemposPost.Count} solicitudes)");
        p95Get.Should().BeLessThan(250);
        p95Post.Should().BeLessThan(400);
    }

    private void CargarVolumen() => _api.ConDb(db =>
    {
        db.Database.SetCommandTimeout(600);
        db.Database.ExecuteSqlRaw("""
            INSERT INTO Asesoras (Codigo, Zona, CupoCredito, Deuda, CampanaOtrosCanales, ComisionableOtrosCanales, Version)
            WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < 49)
            SELECT printf('AS-7%04d', i), 'LZ-0331', 1000000000, 0, 'C-17', 0, 0 FROM n;

            INSERT INTO Pedidos (Id, Campana, Zona, Asesora, Lineas, ValorComisionable, ValorNoComisionable, PorcentajeGanancia, Ganancia, ValorAPagar, FechaHoraUtc)
            WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 2000000)
            SELECT printf('V-%012d', i), 'C-' || (i % 16), printf('LZ-%04d', i % 2100), 'AS-52996', '[]',
                   300000, 6000, 30, 90000, 216000, datetime('2026-01-01', '+' || (i % 300) || ' days', '+' || (i % 1440) || ' minutes')
            FROM n;
            """);
        return db.Database.ExecuteSqlRaw("ANALYZE;");
    });

    private static double P95(List<double> tiempos) => tiempos.Order().ElementAt((int)Math.Ceiling(tiempos.Count * 0.95) - 1);
}
