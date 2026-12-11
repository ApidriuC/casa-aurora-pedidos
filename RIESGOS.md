# Riesgos técnicos

Escala: **Alta / Media / Baja**.

| # | Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|---|
| R1 | **La líder cierra la pestaña (o Android la mata) con un pedido sin confirmar.** El pedido solo vive en memoria y se pierde. | Media | Alto | La pantalla dice claro "aún NO está registrado" y "no cierres esta página". El listado del servidor es la verdad. Pendiente: aviso `beforeunload` y, si la empresa lo aprueba frente a la Ley 1581, almacenamiento cifrado y temporal. |
| R2 | **Sin señal varios minutos, la líder no puede digitar el siguiente pedido** porque el formulario queda bloqueado hasta confirmar el actual. | Alta | Medio | Se eligió así para no duplicar pedidos. Mejora: una cola en memoria con varios pedidos, cada uno con su clave (ver DECISIONES, "Si tuviera más tiempo"). |
| R3 | **Pico del cierre**: 43 % de ~108.000 pedidos en 3 horas (~4,3 por segundo en promedio, más en los picos). SQLite admite un solo escritor. | Alta | Alto | SQLite es solo para correr local. En producción va SQL Server (más concurrencia, bloqueo por fila). Medido local: POST p95 = 114 ms con 50 concurrentes. Hacer prueba de carga real antes del cierre. |
| R4 | **El cupo se comparte con la línea telefónica y la web.** Aquí la deuda vive en esta base. Si otro canal registra al mismo tiempo, el cupo podría pasarse. | Media | Alto | En producción el cupo debe validarse en un solo lugar (sistema comercial o servicio de cupo) con una reserva atómica. |
| R5 | **"Otros canales" es un dato inicial fijo.** Si la asesora pide por web después de la carga, el acumulado queda corto y la ganancia puede salir en un tramo menor. | Media | Medio | Sincronizar ese valor con el sistema comercial (evento o consulta) antes de liquidar. |
| R6 | **Sesión simulada desplegada por error.** Los tokens de prueba están en `appsettings.Development.json`. | Baja | Alto | Solo se cargan en el entorno Development. En producción se usa Entra ID (JWT) y se elimina el esquema simulado. |
| R7 | **Reloj simulado en producción** asignaría pedidos a una campaña equivocada. | Baja | Alto | `Reloj:InicioSimulado` solo existe en `appsettings.Development.json`. Sin ese valor se usa la hora real. |
| R8 | **Pedido enviado antes del cierre y reintentado después** entra en la campaña siguiente (otros precios y otra escala). | Media | Medio | Es la regla del negocio (cuenta la hora en que el servidor lo recibe). La confirmación muestra la campaña asignada. Avisar a las líderes que no dejen pedidos para el último minuto. |
| R9 | **Muchos pedidos simultáneos de la misma asesora** agotan los reintentos optimistas. | Baja | Bajo | Hasta 10 reintentos con espera aleatoria. Si se agotan, responde 503 y el cliente reintenta con la misma clave, sin duplicar. Probado con 12 simultáneos. |
| R10 | **Crecimiento de datos**: ~1,8 millones de pedidos al año. | Alta | Medio | Índices por (zona, campaña, fecha) y (asesora, campaña). GET p95 = 2,5 ms con 2.000.000. En producción: partición por campaña y archivo de campañas viejas. |
| R11 | **Catálogo y escala en código.** Cada campaña nueva requiere desplegar. | Alta | Medio | Cargar campañas, catálogo y escala desde el sistema comercial o una tabla de configuración. |
| R12 | **Límite de 30 solicitudes por minuto por líder.** Con reintentos automáticos cada 10 s más uso normal se puede llegar al límite. | Baja | Bajo | El cliente envía de a un pedido y trata el 429 como falla temporal (reintenta con la misma clave). |
| R13 | **Datos de asesoras en registros (logs).** | Media | Medio | No se registra el cuerpo de las solicitudes. Revisar los logs de producción para que no tengan cupo ni deuda. |
| R14 | **Vulnerabilidad en `SQLitePCLRaw.lib.e_sqlite3` 2.1.11** (aviso NU1903 al compilar). | Baja | Bajo | Solo afecta la ejecución local. En producción no se usa SQLite. Actualizar el paquete cuando EF Core lo traiga. |
| R15 | **Celulares de gama baja**: el bundle del cliente pesa 130 KB comprimido. | Media | Bajo | Sin librerías de UI pesadas. Pendiente: medir en un equipo real con 4G lenta. |
