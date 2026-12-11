# Guía: agregar "pedido mínimo por asesora"

Guía para un desarrollador nuevo. Sigue los pasos en orden; cada uno dice qué archivo tocar.

## 1. Define la regla antes de programar

Escribe la respuesta en `DECISIONES.md` (sección Supuestos):

- **¿Mínimo de qué?** Recomendado: valor a **precio de catálogo** del pedido.
- **¿Cuentan las ayudas de venta (no comisionables)?** Recomendado: **no**, porque no son venta de la asesora.
- **¿Por pedido o por campaña?** Recomendado: **por pedido** (cada pedido debe llegar al mínimo).
- **¿Cuánto?** Lo define negocio por campaña. Ejemplo: 100.000.

En esta guía se usa: *el valor comisionable de cada pedido debe ser mayor o igual al mínimo de la campaña*.

## 2. Servidor

### 2.1 Dominio: la campaña conoce su mínimo

`backend/src/Pedidos.Domain/Entidades/Campana.cs`

```csharp
public record Campana(string Codigo, DateTime InicioUtc, DateTime FinUtc, EscalaGanancia Escala,
    IReadOnlyDictionary<string, ProductoCatalogo> Catalogo, long PedidoMinimo = 0)
{
    public bool EstaVigente(DateTime instanteUtc) => instanteUtc >= InicioUtc && instanteUtc < FinUtc;
    public bool CumpleMinimo(long valorComisionable) => valorComisionable >= PedidoMinimo;
}
```

`PedidoMinimo = 0` deja igual a las campañas que no lo tienen.

### 2.2 Datos: el mínimo de la nueva campaña

`backend/src/Pedidos.Infrastructure/Datos/DatosIniciales.cs`: crea la campaña nueva (copia `C17`) y pásale el mínimo, por ejemplo `PedidoMinimo: 100_000`. Agrégala al arreglo `Todas`.

### 2.3 Caso de uso: validar después de liquidar

`backend/src/Pedidos.Application/UseCases/RegistrarPedido.cs`, justo después de `Pedido.Liquidar(...)` y **antes** de revisar el cupo:

```csharp
if (!campana.CumpleMinimo(pedido.ValorComisionable))
    return Invalido([new ErrorCampo("lineas",
        $"El pedido mínimo en {campana.Codigo} es {campana.PedidoMinimo:N0} a precio de catálogo (sin ayudas de venta).")]);
```

Por qué aquí: el mínimo depende de los precios, y los precios solo los conoce el servidor. Se responde **400 con el campo `lineas`**, el mismo formato de los demás errores, así el cliente ya sabe mostrarlo.

### 2.4 Pruebas del servidor

`backend/tests/Pedidos.Tests/`: crea `PedidoMinimoTests.cs` usando `ApiFactory`. Usa `_api.Reloj.Fijar(...)` para estar dentro de la campaña nueva. Casos:

- por debajo del mínimo → 400 con `campo == "lineas"`;
- exactamente el mínimo → 201;
- solo ayudas de venta (no comisionables) → 400;
- campaña sin mínimo (C-17) → sigue igual (las pruebas actuales deben seguir pasando).

## 3. Cliente

El cliente **no** puede calcular el valor del pedido porque no tiene precios (decisión de seguridad y de la Ley 1581). Por eso:

1. **No agregues la validación en `utils/validacion.ts`**: el cliente no tiene con qué calcularla. La coherencia se logra mostrando el error del servidor en el mismo lugar que los demás.
2. **Muestra el mínimo como ayuda** para que la líder lo sepa antes de enviar:
   - `frontend/src/config/constants.ts`: `export const PEDIDO_MINIMO = Number(import.meta.env.VITE_PEDIDO_MINIMO ?? 0);`
   - `frontend/src/components/FormularioPedido.tsx`, debajo del título "Líneas": si `PEDIDO_MINIMO > 0`, un `<p id="ayuda-minimo">` con el texto "Pedido mínimo: …" (usa `formatoPesos`) y `aria-describedby="ayuda-minimo"` en el botón "Registrar pedido".
3. **El error ya se muestra solo**: el servidor responde `campo: "lineas"` y el formulario lo pone en el resumen de errores (con foco) y debajo de "Líneas". No hay que cambiar `useColaPedidos`: si el rechazo llega al volver la señal, el pedido queda en la cola con el mismo mensaje y el botón Corregir lo lleva al formulario.

### Pruebas del cliente

`frontend/src/__test__/PedidosPage.test.tsx`: copia la prueba "muestra los errores del servidor en la línea correspondiente" y cambia la respuesta simulada por:

```ts
errorAxios(400, { errores: [{ campo: 'lineas', mensaje: 'El pedido mínimo en C-18 es 100.000…' }] })
```

Verifica que el mensaje aparece en el resumen (`role="alert"`). La prueba de accesibilidad con axe debe seguir pasando.

## 4. Cierra

1. `npm test` en la raíz: todo debe pasar.
2. Agrega una entrada en `DECISIONES.md` con la regla elegida y sus alternativas.
3. Commits pequeños, por ejemplo: "Dominio: pedido mínimo por campaña", "Validar pedido mínimo al registrar", "Mostrar pedido mínimo en el formulario".

## Mapa rápido del código

| Quiero cambiar… | Archivo |
|---|---|
| Reglas de una campaña (fechas, escala, catálogo) | `Infrastructure/Datos/DatosIniciales.cs` |
| Cálculo de ganancia y valor a pagar | `Domain/Entidades/Pedido.cs` |
| Reglas al registrar (cupo, catálogo, idempotencia) | `Application/UseCases/RegistrarPedido.cs` |
| Formato del cuerpo (asesora, líneas, cantidades) | `Application/Validators/RegistrarPedidoValidator.cs` y `frontend/src/utils/validacion.ts` (mantener iguales) |
| Respuestas HTTP | `WebApi/Endpoints/PedidosEndpoints.cs` |
| Formulario | `frontend/src/components/FormularioPedido.tsx` |
| Sugerencias de productos de la campaña | `frontend/src/config/constants.ts` (`PRODUCTOS_CAMPANA`, sin precios) |
| Envío, cola sin señal y reintentos | `frontend/src/hooks/useColaPedidos.ts` y `components/ColaPendientes.tsx` |
