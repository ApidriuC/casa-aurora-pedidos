# Incidente: pedidos perdidos en el cierre de C-16 (LZ-0587)

## Qué pasó

La líder de LZ-0587 digitó 35 pedidos y vio "Pedido guardado" en todos. Tres asesoras (AS-48812, AS-49030 y AS-50177) nunca recibieron el suyo.

## Hipótesis y evidencia

| Hipótesis | ¿Se sostiene? | Evidencia en los registros |
|---|---|---|
| La líder no los envió | No | La app registró `pedido=33`, `34` y `35` con "Pedido guardado" (20:55:47, 21:00:20, 21:05:09). Sí los digitó. |
| El servidor falló | No | `errores_5xx=0` a las 21:30 y a las 23:30. A las 21:30 la CPU estaba en 38 % y el pool en 9/40. Todo lo que llegó se respondió (201 o 409). |
| El cierre de las 23:59 | No | La cola se envió entre 21:48 y 21:51, dos horas antes del cierre. Además, lo que llega después del cierre no se pierde: entra en C-17 (`P-2251408`). |
| El límite de 30 por minuto | No | `rechazos_por_limite total=0`. Se enviaron 32 pedidos en unos 3 minutos (~11 por minuto). |
| Falta de cupo (soporte) | No | La consulta de las 09:41 dice `cupo_disponible=si` para las tres. El único 409 fue el de AS-48420, y la app sí lo notificó. |
| Consulta con datos viejos | No | `replica_lectura retraso=0s`. |
| **Los pedidos nunca llegaron al servidor** | **Sí** | El servidor tiene 31 registrados + 1 rechazado = **32**, igual a la cola enviada (`cola=32`, `enviados=32`). La líder digitó 35. Faltan exactamente 3. |

## Causa raíz

**Capa: cliente (app v1 de la líder, almacenamiento local del navegador).**

1. Cada pedido pendiente se guardaba **junto con una copia del catálogo**. Con 1.850 productos, cada pedido ocupaba unos 146,5 KB: (5.089 − 400) / 32.
2. El almacenamiento local tiene un límite de 5.120 KB. Con 32 pedidos llegó a 5.089 KB.
3. El pedido 33 no cupo: `cola_local escritura no completada; sin reintento`. La cola se quedó en 32.
4. **La app mostró "Pedido guardado" de todos modos**, porque el mensaje no dependía de que la escritura funcionara. Lo mismo pasó con los pedidos 34 y 35.
5. Al volver la señal, la app envió las 32 que sí estaban en la cola y las borró. Las 3 últimas nunca existieron fuera de la pantalla.

En resumen: el error de almacenamiento se ignoró y se le confirmó a la líder algo que no había pasado.

## Por qué es más grave en C-17

El catálogo de C-17 tiene 2.400 productos, unos 190 KB por pedido. Caben unos **24 pedidos** antes de llenar el almacenamiento. En el cierre de C-16, **670 de las 2.100 líderes (32 %) digitaron más de 24**. A las 09:52 la v1 1.9.4 ya había descargado el catálogo de C-17, así que si nada cambia el problema se repite a mayor escala.

## Cómo lo evita este corte

| Problema de la v1 | En este corte |
|---|---|
| Copia del catálogo en el celular | El celular no tiene catálogo ni precios. Solo el servidor liquida. |
| Cola en el almacenamiento local (límite de 5 MB) | La cola vive solo en memoria, sin catálogo y sin ese límite. Nada queda en el celular (Ley 1581). |
| "Pedido guardado" antes de registrar | "Pedido registrado" se muestra **solo con el 201 del servidor**, junto con la campaña, la ganancia y el valor a pagar. |
| Error silencioso y pendientes invisibles | Sin señal el pedido queda en el apartado "Pedidos sin enviar" como "Pendiente — NO registrado". La líder sigue digitando, ve cada pendiente y puede eliminarlo. Al volver la señal se envían solos y cada uno muestra su resultado. |
| Reenvío puede duplicar | Cada pedido tiene una clave de idempotencia que no cambia entre reintentos. El servidor tiene un índice único por zona y clave. |
| Rechazo por cupo avisado tarde | El rechazo llega en el momento, con la asesora presente. |
| Sin forma de verificar | El listado de la zona (con totales) viene del servidor: la líder puede contar lo que realmente quedó. |

Pruebas que lo cubren: `PedidosPage.test.tsx` ("sin señal el pedido queda en la cola y se puede seguir registrando", "se puede eliminar un pedido de la cola…", "un rechazo al volver la señal…") y `ConcurrenciaTests` (reenvíos simultáneos con la misma clave registran un solo pedido).
