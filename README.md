# Pedidos de la zona — Casa Aurora

Corte vertical para que la líder de zona registre pedidos de sus asesoras y vea los pedidos de la campaña.

- **backend/**: API .NET 10 (capas Domain, Application, Infrastructure, WebApi) con EF Core y SQLite.
- **frontend/**: pantalla React + TypeScript (Vite).
- Documentos: [DECISIONES](DECISIONES.md) · [INCIDENTE](INCIDENTE.md) · [RIESGOS](RIESGOS.md) · [GUIA-EXTENSION](GUIA-EXTENSION.md)

## Requisitos

- .NET SDK 10
- Node.js 22 y npm

Solo se usan paquetes públicos (nuget.org y npmjs.org).

## Instalar

```bash
npm run instalar
```

## Probar (un solo comando)

```bash
npm test
```

Corre las pruebas del servidor (xUnit) y las del cliente (Vitest, incluida la revisión de accesibilidad con axe).

Medición de rendimiento (aparte, tarda unos 30 s porque carga 2.000.000 de pedidos):

```bash
npm run test:rendimiento
```

## Ejecutar

En dos terminales:

```bash
npm run api   # http://localhost:5080
npm run web   # http://localhost:5173
```

- La base `pedidos.db` se crea sola con los datos de la zona LZ-0331.
- En desarrollo el reloj de la API arranca el **19 de noviembre de 2026 a las 08:00** (dentro de C-17) para poder registrar pedidos. Se cambia en `backend/src/Pedidos.WebApi/appsettings.Development.json` (`Reloj:InicioSimulado`).
- En la parte de arriba de la pantalla se elige la sesión simulada: líder de LZ-0331 o gerente regional.

Tokens de desarrollo (cabecera `Authorization: Bearer <token>`):

| Token | Rol | Zona |
|---|---|---|
| `dev-lider-lz0331` | LIDER_ZONA | LZ-0331 |
| `dev-gerente-lz0331` | GERENTE_REGIONAL | LZ-0331 |
| `dev-lider-lz0412` | LIDER_ZONA | LZ-0412 |

Ejemplo:

```bash
curl -X POST http://localhost:5080/api/v1/pedidos \
  -H "Authorization: Bearer dev-lider-lz0331" \
  -H "Idempotency-Key: 6f1c2a52-6f43-4c1e-9d3a-2f7f8f0b1a10" \
  -H "Content-Type: application/json" \
  -d '{"asesora":"AS-50211","lineas":[{"producto":"10452","cantidad":2}]}'

curl "http://localhost:5080/api/v1/pedidos?campana=C-17&pagina=1&tamano=50" \
  -H "Authorization: Bearer dev-lider-lz0331"
```

## Endpoints

| Método | Ruta | Quién | Respuestas |
|---|---|---|---|
| POST | `/api/v1/pedidos` | LIDER_ZONA | 201, 400, 401, 403, 404, 409 (`CUPO_INSUFICIENTE`, `SIN_CAMPANA_VIGENTE`), 422 (`CLAVE_REUTILIZADA`), 429, 503 (`REINTENTAR`) |
| GET | `/api/v1/pedidos?campana=C-17&pagina=1&tamano=50` | LIDER_ZONA, GERENTE_REGIONAL | 200, 400, 401 |

## Estructura

```
backend/
  src/Pedidos.Domain          Asesora, Pedido, campaña, escala de ganancia
  src/Pedidos.Application     casos de uso RegistrarPedido y ListarPedidos, validación
  src/Pedidos.Infrastructure  EF Core + SQLite, datos iniciales, catálogo de C-17
  src/Pedidos.WebApi          endpoints, sesión simulada, límite por usuario
  tests/Pedidos.Tests         pruebas de integración, concurrencia y rendimiento
frontend/src
  components  pages  hooks  services  utils  config  interfaces  __test__
```
