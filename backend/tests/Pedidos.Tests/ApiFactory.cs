using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Pedidos.Domain;
using Pedidos.Infrastructure.Persistencia;

namespace Pedidos.Tests;

public class RelojFijo : TimeProvider
{
    public DateTimeOffset Ahora { get; set; } = HoraColombia.AUtc(2026, 11, 19, 8, 0);
    public override DateTimeOffset GetUtcNow() => Ahora;
    public void Fijar(int mes, int dia, int hora, int minuto, int segundo = 0) =>
        Ahora = new DateTimeOffset(2026, mes, dia, hora, minuto, segundo, HoraColombia.Desfase);
}

public class ApiFactory : WebApplicationFactory<Program>
{
    public const string Lider = "t-lider-0331";
    public const string Gerente = "t-gerente-0331";
    public const string LiderOtraZona = "t-lider-0412";

    private readonly string _archivo = Path.Combine(Path.GetTempPath(), $"pedidos-{Guid.NewGuid():N}.db");
    public RelojFijo Reloj { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:Pedidos", $"Data Source={_archivo};Default Timeout=60");
        builder.UseSetting("LimitePorMinutoPorUsuario", "100000");
        builder.UseSetting($"SesionesSimuladas:{Lider}:Usuario", "lider");
        builder.UseSetting($"SesionesSimuladas:{Lider}:Rol", "LIDER_ZONA");
        builder.UseSetting($"SesionesSimuladas:{Lider}:Zona", "LZ-0331");
        builder.UseSetting($"SesionesSimuladas:{Gerente}:Usuario", "gerente");
        builder.UseSetting($"SesionesSimuladas:{Gerente}:Rol", "GERENTE_REGIONAL");
        builder.UseSetting($"SesionesSimuladas:{Gerente}:Zona", "LZ-0331");
        builder.UseSetting($"SesionesSimuladas:{LiderOtraZona}:Usuario", "lider2");
        builder.UseSetting($"SesionesSimuladas:{LiderOtraZona}:Rol", "LIDER_ZONA");
        builder.UseSetting($"SesionesSimuladas:{LiderOtraZona}:Zona", "LZ-0412");
        builder.ConfigureServices(s => s.Replace(ServiceDescriptor.Singleton<TimeProvider>(Reloj)));
    }

    public HttpClient Cliente(string token)
    {
        var c = CreateClient();
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return c;
    }

    public T ConDb<T>(Func<PedidosDbContext, T> f)
    {
        using var scope = Services.CreateScope();
        return f(scope.ServiceProvider.GetRequiredService<PedidosDbContext>());
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        foreach (var f in new[] { _archivo, _archivo + "-wal", _archivo + "-shm" })
            try { File.Delete(f); } catch (IOException) { }
    }
}

public static class Http
{
    public static object Pedido(string asesora, params (string producto, int cantidad)[] lineas) =>
        new { asesora, lineas = lineas.Select(l => new { l.producto, l.cantidad }) };

    // Igual que el cliente real: ante un 503 reenvía con la misma clave.
    public static async Task<HttpResponseMessage> Registrar(this HttpClient c, object cuerpo, string? clave = null)
    {
        clave ??= Guid.NewGuid().ToString();
        while (true)
        {
            var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/pedidos") { Content = JsonContent.Create(cuerpo) };
            req.Headers.Add("Idempotency-Key", clave);
            var r = await c.SendAsync(req);
            if (r.StatusCode != System.Net.HttpStatusCode.ServiceUnavailable) return r;
        }
    }
}
