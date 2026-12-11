# Registro de decisiones — DS-FS-20261119-semc
Inicio: 17:15:24 · Fin de la Parte 1: 17:36 · Fin: (pendiente)

## Supuestos

| # | Supuesto | Por qué lo asumí | Qué cambiaría si es falso |
|---|---|---|---|
| S1 | La prueba empezó a las 17:15:24: dos horas antes del límite de entrega (19:15:24). | Es la hora en que se abrió el enunciado. | Solo las horas de este registro. |
| S2 | Los pedidos del 8 de noviembre son de **C-16** (C-16 terminó el 8 a las 23:59). No suman al acumulado de C-17 ni salen en su listado. | Regla: un pedido es de la campaña vigente cuando el servidor lo recibe. | Cambiarían los porcentajes de S1, S4 y S5 y los totales. |
| S3 | La escala de C-16 es 25 % / 30 % (77.500 / 310.000 y 144.000 / 480.000). | Sale de los datos; solo se usa para los pedidos históricos. | Nada en C-17. |
| S4 | El valor de "otros canales" es un dato fijo de la carga inicial para C-17. | El enunciado lo da como dato inicial. | Habría que consultarlo al sistema comercial al liquidar (RIESGOS R5). |
| S5 | La deuda vive en esta base y sube con cada pedido aceptado. Pagos y otros canales no la actualizan aquí. | Solo existen estos dos endpoints. | Integrar con el sistema de cartera (RIESGOS R4). |
| S6 | El token del gerente regional trae la zona que consulta. | "Cada usuario ve su zona". | Con varias zonas por gerente: lista de zonas en el token y parámetro `zona` validado contra ella. |
| S7 | Los índices de error van desde 0: `lineas[1].cantidad` es la segunda línea. En pantalla se muestra "Línea 2". | Convención de rutas JSON; coincide con el ejemplo del contrato. | Cambiar el validador y `campoServidorAFormulario`. |
| S8 | Misma clave con **otro cuerpo** → 422 `CLAVE_REUTILIZADA`. Misma clave pasadas 24 h → 422. | El contrato no lo define; 422 es lo usual en idempotencia. | Cambiar el código en el endpoint. |
| S9 | Solo los pedidos **aceptados** guardan su clave. Si un pedido fue rechazado (400, 404, 409), reenviarlo con la misma clave lo evalúa otra vez. | Un rechazo no deja efectos, así que reevaluar es seguro, y no hace falta otra tabla. | Guardar también las respuestas de error (tabla de idempotencia). |
| S10 | Se permiten pedidos con solo ayudas de venta (ganancia 0) y productos repetidos en varias líneas. | El enunciado no lo prohíbe. | Agregar la regla al validador en las dos capas. |
| S11 | El código de producto solo debe venir con contenido; su existencia la valida el catálogo del servidor. | El catálogo solo vive en el servidor. | Agregar el formato en las dos capas. |
| S12 | Los totales del listado son de **toda** la zona en la campaña, no solo de la página. | Así lo pide la pantalla ("totales"). | Sumar en el cliente solo la página. |
| S13 | Hora de Colombia fija en UTC−5. | Colombia no tiene horario de verano. | Usar `TimeZoneInfo` "America/Bogota". |
| S14 | El cliente lista la campaña configurada (`VITE_CAMPANA`, por defecto C-17). | No hay endpoint de campañas y no se deben agregar. | Endpoint o claim con la campaña vigente. |
| S15 | Si los reintentos por concurrencia se agotan, la API responde 503 `REINTENTAR` con `Retry-After`. | El contrato no cubre el caso; 503 hace que el cliente reintente con la misma clave. | Usar 409 con otro código. |

## Decisiones

### D-01 .NET 10 + React con TypeScript
- **Tema:** stack
- **Contexto:** La tecnología debe estar aprobada por IAS y correr local.
- **Alternativas consideradas:** (a) .NET + React: lo que usa el equipo de Línea Directa; tipado en ambos lados. (b) Node/TypeScript de punta a punta: un solo lenguaje, pero menos control de concurrencia y transacciones con EF, y no es el estándar del equipo. (c) .NET 8 LTS: más soporte, pero los proyectos actuales ya usan net10.0.
- **Decisión:** .NET 10 (API) y React + TypeScript (cliente).
- **Por qué:** Es el stack aprobado y el que el equipo mantiene. La sustentación y el mantenimiento son más simples.
- **Consecuencias y trade-offs:** Dos lenguajes: las reglas de validación se escriben dos veces (ver D-19).
- **Dónde se ve:** `backend/`, `frontend/`.

### D-02 Arquitectura por capas como los proyectos de Línea Directa
- **Tema:** arquitectura
- **Contexto:** El corte debe poder extenderse; el equipo ya usa Domain / Application / Infrastructure / WebApi.
- **Alternativas consideradas:** (a) Un solo proyecto: más rápido, pero mezcla reglas de negocio con EF y HTTP. (b) Capas + CQRS con mediador (como `Elede.Cqrs`): igual al equipo, pero esos paquetes son privados y aquí solo se pueden usar paquetes públicos. (c) Capas con casos de uso como clases simples.
- **Decisión:** (c) Capas con casos de uso `RegistrarPedido` y `ListarPedidos` como clases inyectadas.
- **Por qué:** Misma organización que conoce el equipo, sin dependencias privadas ni un mediador que con dos casos de uso no aporta.
- **Consecuencias y trade-offs:** Si crecen los casos de uso, se puede pasar a un mediador sin mover las reglas.
- **Dónde se ve:** `backend/src/*`.

### D-03 Solo paquetes públicos
- **Tema:** operación
- **Contexto:** La máquina tiene el feed privado de LD configurado; la prueba es independiente.
- **Alternativas consideradas:** (a) Usar el feed global: falla para quien no tiene acceso. (b) `nuget.config` y `.npmrc` en el repo apuntando solo a los registros públicos.
- **Decisión:** (b).
- **Por qué:** Cualquiera puede clonar y restaurar.
- **Consecuencias y trade-offs:** No se usan librerías internas (`@lineadirecta/ui`, `Elede.*`).
- **Dónde se ve:** `backend/nuget.config`, `frontend/.npmrc`.

### D-04 Minimal APIs en vez de controladores
- **Tema:** patrón
- **Contexto:** Solo hay dos endpoints.
- **Alternativas consideradas:** (a) Controladores MVC: conocidos, más código ceremonial. (b) Minimal APIs agrupadas en un archivo.
- **Decisión:** (b).
- **Por qué:** Menos código para dos rutas; autorización, límite y respuestas quedan juntos y fáciles de leer.
- **Consecuencias y trade-offs:** Si crecen los endpoints, conviene un archivo por recurso.
- **Dónde se ve:** `WebApi/Endpoints/PedidosEndpoints.cs`.

### D-05 EF Core con SQLite local; SQL Server en producción
- **Tema:** datos
- **Contexto:** Debe correr local sin instalar nada más; en producción hay picos de cierre.
- **Alternativas consideradas:** (a) SQL Server en Docker: igual a producción, pero exige Docker. (b) EF InMemory: no tiene transacciones, índices únicos ni concurrencia real; no prueba nada de lo importante. (c) SQLite en archivo: real, con índices, transacciones y triggers.
- **Decisión:** (c) para local y pruebas; el código no depende de SQLite salvo la cola de escritura (D-16).
- **Por qué:** Corre con `dotnet run` y prueba concurrencia e idempotencia de verdad.
- **Consecuencias y trade-offs:** Un solo escritor; no sirve para producción (RIESGOS R3). Se usa `EnsureCreated` en vez de migraciones.
- **Dónde se ve:** `Infrastructure/Persistencia/PedidosDbContext.cs`, `Datos/DatosIniciales.cs`.

### D-06 Dos entidades: Asesora y Pedido
- **Tema:** diseño
- **Contexto:** El enunciado pide dos entidades. Catálogo, campañas y escala son datos iniciales.
- **Alternativas consideradas:** (a) Tablas para catálogo, campañas y escala: más flexible, pero más entidades de las pedidas. (b) Asesora y Pedido en la base; campañas, catálogo y escala como datos en código.
- **Decisión:** (b). La asesora guarda cupo, deuda y lo pedido por otros canales.
- **Por qué:** Cumple el alcance y deja la regla de negocio en el dominio (`EscalaGanancia`, `Campana`).
- **Consecuencias y trade-offs:** Cambiar de campaña requiere desplegar (RIESGOS R11).
- **Dónde se ve:** `Domain/Entidades/`, `Infrastructure/Datos/DatosIniciales.cs`.

### D-07 Líneas guardadas como JSON dentro del pedido
- **Tema:** datos
- **Contexto:** Las líneas son parte del pedido y no se consultan por separado.
- **Alternativas consideradas:** (a) Tabla hija de líneas: normalizada, pero exige un join o una segunda consulta por página. (b) Columna JSON con precio y comisionable copiados al registrar.
- **Decisión:** (b).
- **Por qué:** El pedido es inmutable y se lee completo. Guardar el precio usado deja trazabilidad aunque el catálogo cambie.
- **Consecuencias y trade-offs:** No se puede consultar "qué asesoras pidieron el producto X" con SQL simple; para eso habría un reporte aparte.
- **Dónde se ve:** `PedidosDbContext.cs` (conversión), `LineaPedido.cs`.

### D-08 Concurrencia optimista sobre la asesora
- **Tema:** datos
- **Contexto:** Dos pedidos simultáneos de una asesora no pueden pasar el cupo ni liquidarse con un acumulado sin el otro.
- **Alternativas consideradas:** (a) Bloqueo pesimista (`UPDLOCK` en SQL Server): simple en SQL Server, no existe en SQLite. (b) Transacción serializable: bloquea más de lo necesario en el pico. (c) Candado en memoria: no funciona con varias instancias. (d) Columna `Version` en la asesora como token de concurrencia: cada pedido la sube; si otro pedido de la misma asesora entró primero, el guardado falla y se vuelve a liquidar.
- **Decisión:** (d), con hasta 10 reintentos y espera aleatoria corta; si se agotan, 503 (S15).
- **Por qué:** Sirve igual en SQLite y SQL Server y en varias instancias. Choques de la misma asesora son raros (una líder digita de a un pedido).
- **Consecuencias y trade-offs:** Bajo mucha contención sobre la misma asesora hay reintentos. Probado: 12 pedidos simultáneos aceptan exactamente 6 y la deuda queda en 796.814 (≤ 800.000).
- **Dónde se ve:** `Asesora.Version`, `RegistrarPedido.cs`, `ConcurrenciaTests.cs`.

### D-09 Acumulado calculado al liquidar
- **Tema:** diseño
- **Contexto:** El acumulado incluye otros canales y los pedidos de la app en la campaña.
- **Alternativas consideradas:** (a) Guardar el acumulado en la asesora: rápido, pero es otro dato que mantener por campaña. (b) Sumar los pedidos de la asesora en la campaña con un índice (asesora, campaña).
- **Decisión:** (b), más el valor de otros canales.
- **Por qué:** Una asesora tiene pocos pedidos por campaña; la suma con índice es inmediata y nunca queda desfasada. La consistencia la da la versión de D-08.
- **Consecuencias y trade-offs:** Una consulta extra por pedido.
- **Dónde se ve:** `PedidoRepositorio.ComisionableEnAppAsync`.

### D-10 Dinero en pesos enteros y redondeo hacia arriba en el medio peso
- **Tema:** diseño
- **Contexto:** Ganancia en pesos enteros; la fracción de medio peso sube (S2: 43.012,5 → 43.013).
- **Alternativas consideradas:** (a) `double`: errores de precisión. (b) `decimal` para calcular y `long` para guardar, con `MidpointRounding.AwayFromZero`. (c) Redondeo bancario (por defecto en .NET): daría 43.012, incorrecto.
- **Decisión:** (b).
- **Por qué:** Exacto y cumple la regla.
- **Consecuencias y trade-offs:** Ninguna relevante.
- **Dónde se ve:** `Pedido.Liquidar`, prueba S2.

### D-11 La campaña la decide el reloj del servidor
- **Tema:** diseño
- **Contexto:** El pedido pertenece a la campaña vigente cuando el servidor lo recibe. Hoy (diciembre) no hay campaña vigente en los datos.
- **Alternativas consideradas:** (a) Que el cliente envíe la campaña: inseguro. (b) `TimeProvider` inyectado: en pruebas se fija la hora; en desarrollo se usa un reloj desplazado que arranca el 19-11-2026 08:00.
- **Decisión:** (b).
- **Por qué:** Prueba exacta de los bordes (23:59:59 entra en C-17; 00:00 del 30 ya no) y demo funcional.
- **Consecuencias y trade-offs:** Hay que cuidar que el reloj simulado no llegue a producción (RIESGOS R7).
- **Dónde se ve:** `RelojDesplazado.cs`, `appsettings.Development.json`, `BordesTests`.

### D-12 Idempotencia guardada en el pedido
- **Tema:** patrón
- **Contexto:** La misma clave y el mismo cuerpo deben devolver la respuesta original durante 24 horas, incluso con reenvíos simultáneos.
- **Alternativas consideradas:** (a) Tabla de idempotencia aparte con la respuesta: guarda también errores, pero es otra entidad. (b) Caché distribuida (Redis): se pierde si se reinicia y no es atómica con el pedido. (c) Clave y huella SHA-256 del cuerpo en el propio pedido, con índice único (zona, clave).
- **Decisión:** (c).
- **Por qué:** El pedido y su clave se guardan en la misma transacción: no puede haber pedido sin clave ni clave sin pedido. El índice único frena el doble registro aun si dos reenvíos llegan juntos.
- **Consecuencias y trade-offs:** Los rechazos no se recuerdan (S9). La clave es por zona para que una líder no pueda leer pedidos de otra adivinando claves.
- **Dónde se ve:** `Pedido.ClaveIdempotencia`, `RegistrarPedido.cs`, `ConcurrenciaTests`.

### D-13 Pedido inmutable en tres niveles
- **Tema:** seguridad
- **Contexto:** Un pedido registrado no se puede cambiar.
- **Alternativas consideradas:** (a) Solo no exponer endpoints de edición. (b) Además, entidad sin setters públicos y triggers en la base que rechazan UPDATE y DELETE.
- **Decisión:** (b).
- **Por qué:** Protege incluso contra un error de código o un script manual.
- **Consecuencias y trade-offs:** Una corrección se hace con un pedido nuevo (anulación), no editando.
- **Dónde se ve:** `Pedido.cs`, `DatosIniciales.PrepararAsync`, prueba `Un_pedido_registrado_es_inmutable_en_la_base`.

### D-14 Sesión simulada con un esquema de autenticación propio
- **Tema:** seguridad
- **Contexto:** No hay proveedor real; el token debe traer usuario, rol y zona.
- **Alternativas consideradas:** (a) JWT firmado con una llave local: más parecido a producción, pero exige un emisor y no aporta a la prueba. (b) Tokens opacos de desarrollo mapeados a usuario, rol y zona, como un `AuthenticationHandler` de ASP.NET.
- **Decisión:** (b).
- **Por qué:** El resto del código (autorización por rol y claim `zona`) queda igual que en producción.
- **Cómo entraría la identidad corporativa:** reemplazar el esquema por `AddJwtBearer` contra **Microsoft Entra ID**. El rol llega como *app role* (LIDER_ZONA, GERENTE_REGIONAL) y la zona como claim (atributo de extensión del usuario o grupo). Las líderes son independientes: se registran como usuarios invitados (B2B) o en Entra External ID. En el cliente se usa MSAL con el token en memoria (no en `localStorage`).
- **Consecuencias y trade-offs:** Los tokens de desarrollo solo existen en `appsettings.Development.json`.
- **Dónde se ve:** `Seguridad/SesionSimuladaHandler.cs`, `Program.cs`.

### D-15 Protección de datos sensibles en el servidor
- **Tema:** seguridad
- **Contexto:** Reserva comercial (la líder no ve cupo ni deuda) y Ley 1581.
- **Alternativas consideradas:** (a) Mensaje de cupo con montos ("le faltan $8.787"): útil, pero revela la deuda. (b) Mensaje sin montos; 404 igual para "no existe" y "otra zona"; `Cache-Control: no-store` en todas las respuestas; CORS solo para el origen del cliente; nada de cupo o deuda en los DTO.
- **Decisión:** (b).
- **Por qué:** Cumple la reserva y evita enumerar asesoras de otras zonas.
- **Consecuencias y trade-offs:** La líder no sabe cuánto reducir el pedido; debe hablar con la empresa.
- **Dónde se ve:** `PedidosEndpoints.cs`, `Program.cs`, pruebas `Asesora_inexistente_y_de_otra_zona_responden_igual` y `Las_respuestas_no_se_cachean_ni_exponen_cupo_o_deuda`.

### D-16 Cola de escritura para SQLite
- **Tema:** rendimiento
- **Contexto:** La primera medición dio POST p95 = 1.028 ms con 50 concurrentes: SQLite admite un solo escritor y las conexiones esperaban por bloqueo.
- **Alternativas consideradas:** (a) Subir el tiempo de espera: no baja la latencia. (b) `synchronous=NORMAL`: más rápido, pero se pueden perder pedidos confirmados si se va la luz. (c) Semáforo de un solo escritor en el repositorio.
- **Decisión:** (c). Resultado: POST p95 = 114 ms.
- **Por qué:** Ordena las escrituras sin esperas de bloqueo y sin sacrificar durabilidad.
- **Consecuencias y trade-offs:** Solo vale para una instancia y es propio de SQLite; en SQL Server se quita.
- **Dónde se ve:** `PedidoRepositorio.RegistrarAsync`.

### D-17 Listado: paginación por desplazamiento y totales en SQL
- **Tema:** rendimiento
- **Contexto:** GET p95 ≤ 250 ms con 2.000.000 de pedidos; una zona tiene hasta 60 pedidos por campaña.
- **Alternativas consideradas:** (a) Paginación por cursor: mejor para listas enormes, pero aquí hay como mucho 60 filas por zona y campaña. (b) Totales precalculados: más rápidos, pero otro dato que mantener. (c) `OFFSET` con tamaño ≤ 50 y totales con `SUM` sobre el índice (zona, campaña, fecha).
- **Decisión:** (c).
- **Por qué:** Simple y medido: GET p95 = 2,5 ms con 2.000.000.
- **Consecuencias y trade-offs:** Dos consultas por página (totales e ítems).
- **Dónde se ve:** `PedidoRepositorio.ListarAsync`, `RendimientoTests`.

### D-18 Límite de 30 solicitudes por minuto por usuario
- **Tema:** seguridad
- **Contexto:** La v1 lo tenía; evita abuso de un token.
- **Alternativas consideradas:** (a) Sin límite. (b) Ventana fija por usuario con el limitador de ASP.NET.
- **Decisión:** (b), configurable (`LimitePorMinutoPorUsuario`).
- **Por qué:** Viene en el contexto y el cliente lo maneja como falla temporal.
- **Consecuencias y trade-offs:** En memoria: con varias instancias el límite es por instancia.
- **Dónde se ve:** `Program.cs`.

### D-19 Validación igual en las dos capas
- **Tema:** diseño
- **Contexto:** Validación coherente en cliente y servidor.
- **Alternativas consideradas:** (a) Generar el esquema del cliente desde el servidor (OpenAPI/JSON Schema): una sola fuente, pero más herramientas. (b) Mismas reglas, límites y mensajes escritos en FluentValidation y yup, con pruebas espejo.
- **Decisión:** (b). Lo que depende de precios o del catálogo (producto existente, cupo) solo lo valida el servidor y el cliente lo muestra en el mismo campo.
- **Por qué:** Dos reglas simples no justifican generación de código.
- **Consecuencias y trade-offs:** Si cambia una regla hay que tocar dos archivos (indicado en la guía).
- **Dónde se ve:** `RegistrarPedidoValidator.cs`, `frontend/src/utils/validacion.ts`, `BordesTests`, `validacion.test.ts`.

### D-20 Cliente: Vite, react-hook-form, yup, React Query y axios
- **Tema:** stack
- **Contexto:** Los fronts de LD usan React, react-hook-form, yup, React Query y axios sobre single-spa y webpack.
- **Alternativas consideradas:** (a) Copiar single-spa y webpack: igual al equipo, pero es una app sola. (b) Vite con las mismas librerías.
- **Decisión:** (b). Vitest en vez de Jest (misma API, sin configurar Babel).
- **Por qué:** Mismo código que conoce el equipo, arranque inmediato.
- **Consecuencias y trade-offs:** Integrarlo a single-spa requiere el adaptador de LD.
- **Dónde se ve:** `frontend/`.

### D-21 Sin señal: cola de pedidos en memoria
- **Tema:** diseño
- **Contexto:** Si la señal se cae, la líder no debe volver a digitar y la asesora no debe quedar con dos pedidos. En la reunión de cierre la señal 4G se cae varios minutos y ahí se digitan casi todos los pedidos. Ley 1581: nada de asesoras ni pedidos en el celular. La v1 perdió pedidos por su cola en el almacenamiento local.
- **Alternativas consideradas:** (a) Cola en `localStorage`/IndexedDB como la v1: sobrevive a recargar la página, pero incumple la Ley 1581 y fue la causa del incidente. (b) Service Worker con *background sync*: también guarda en el celular. (c) Un pedido a la vez, con el formulario bloqueado hasta la confirmación: lo más simple, pero frena a la líder justo en el cierre. (d) Cola de varios pedidos en memoria.
- **Decisión:** (d). Cada pedido entra a la cola con su clave de idempotencia. Con señal y cola vacía se envía de inmediato y se confirma en la ventana modal (o vuelve al formulario con los errores). Sin señal queda en el apartado "Pedidos sin enviar" como "Pendiente — NO registrado"; la líder sigue digitando y puede eliminar pendientes. Al volver la señal (evento `online` o cada 10 s) se envían en orden, uno por uno, con su misma clave. Los aceptados pasan a "Registrados al volver la señal" con ganancia y valor a pagar; los rechazados quedan marcados con el motivo y se pueden corregir o eliminar.
- **Por qué:** Cumple el enunciado (no se redigita, no se duplica, nada en el celular) y no frena la producción en el cierre.
- **Consecuencias y trade-offs:** Si se recarga o se cierra la pestaña, o Android la cierra, se pierden los pendientes (RIESGOS R1); la pantalla lo advierte y el navegador pide confirmar antes de cerrar. Sin señal la asesora no conoce su ganancia ni si tiene cupo hasta que se envía (RIESGOS R2).
- **Dónde se ve:** `hooks/useColaPedidos.ts`, `components/ColaPendientes.tsx`, `FormularioPedido.tsx`, pruebas del cliente.

### D-22 Accesibilidad WCAG 2.2 AA
- **Tema:** diseño
- **Contexto:** Android de gama baja (360 × 800) y gerentes en Edge y Firefox.
- **Alternativas consideradas:** (a) Librería de componentes: más peso. (b) HTML semántico con CSS propio.
- **Decisión:** (b): etiquetas visibles, `aria-invalid` y `aria-describedby` en cada campo, resumen de errores con foco y enlaces a cada campo, `role="status"` para envío y confirmación, objetivos táctiles de 44 px, foco visible, tabla con encabezados y desplazamiento horizontal, `lang="es"`.
- **Por qué:** Cumple AA sin librerías y pesa poco en la red de la reunión de cierre.
- **Consecuencias y trade-offs:** Diseño visual básico.
- **Dónde se ve:** `components/`, `index.css`, prueba con axe.

### D-23 Pruebas de integración en el servidor
- **Tema:** pruebas
- **Contexto:** Las reglas clave (cupo, idempotencia, concurrencia, inmutabilidad) dependen de la base.
- **Alternativas consideradas:** (a) Pruebas unitarias con Moq: rápidas, pero no prueban índices, transacciones ni triggers. (b) Pruebas de integración con `WebApplicationFactory` y SQLite real, reloj fijo.
- **Decisión:** (b), con una base nueva por clase.
- **Por qué:** Prueban el contrato HTTP completo y las siete solicitudes del 19 de noviembre en orden, con las cifras exactas.
- **Consecuencias y trade-offs:** Un poco más lentas (~1 s el total).
- **Dónde se ve:** `backend/tests/Pedidos.Tests`.

### D-24 Verificación no funcional
- **Tema:** pruebas
- **Contexto:** Medir el endpoint más exigido y revisar accesibilidad automáticamente.
- **Alternativas consideradas:** (a) k6 o JMeter contra la API levantada: más real, pero otra herramienta por instalar. (b) Prueba xUnit (categoría `Rendimiento`) que carga 2.000.000 de pedidos y mide p95. (c) Playwright + axe en navegador real: más fiel, más pesado. (d) axe-core en jsdom con Vitest.
- **Decisión:** (b) y (d).
- **Por qué:** Corren con los comandos documentados y sin instalar nada más.
- **Consecuencias y trade-offs:** La medición es en proceso (sin red real) y axe en jsdom no evalúa contraste de color.
- **Dónde se ve:** `RendimientoTests.cs`, `PedidosPage.test.tsx`.

### D-25 Commits pequeños en un repositorio público
- **Tema:** proceso
- **Contexto:** Se revisa la historia de commits.
- **Alternativas consideradas:** (a) Un commit al final. (b) Un commit por tarea terminada.
- **Decisión:** (b).
- **Por qué:** Muestra el orden de trabajo.
- **Dónde se ve:** historia de git.

### D-26 Sugerencias de productos sin precios
- **Tema:** diseño
- **Contexto:** Digitar el código de memoria causa errores en la reunión de cierre. El catálogo real de C-17 tiene 2.400 productos y no hay endpoint de catálogo.
- **Alternativas consideradas:** (a) Campo de texto libre: simple, pero propenso a errores. (b) `<select>`: evita errores, pero con 2.400 opciones es inusable en un Android de gama baja. (c) Endpoint de catálogo: el contrato dice que solo hay dos endpoints. (d) Campo de texto con `<datalist>`: se puede escribir el código o buscar por nombre y elegir.
- **Decisión:** (d), con una lista de **código y descripción, sin precios**, en la configuración del cliente.
- **Por qué:** Reduce errores, es nativo y accesible, y no depende del tamaño del catálogo. Los precios siguen solo en el servidor, que es quien valida que el producto exista.
- **Consecuencias y trade-offs:** La lista se duplica en el cliente y hay que actualizarla con cada campaña. Va en el código de la app (no son datos de asesoras), no en el almacenamiento local. Con el catálogo completo conviene cargarla de un archivo estático por campaña.
- **Dónde se ve:** `frontend/src/config/constants.ts` (`PRODUCTOS_CAMPANA`), `FormularioPedido.tsx`.

### D-27 Sin sugerencias en el código de la asesora
- **Tema:** seguridad
- **Contexto:** Se evaluó un autocompletado para el código de la asesora, como el de productos.
- **Alternativas consideradas:** (a) Lista fija de asesoras en el cliente: fácil, pero deja datos de asesoras en el celular y en su caché (Ley 1581), y no hay endpoint para traerlas. (b) Sugerir las asesoras que ya aparecen en los pedidos cargados del listado: cumple porque vive solo en memoria, pero solo cubre la página visible. (c) Sin sugerencias, con formato automático `AS-NNNNN` al escribir.
- **Decisión:** (c).
- **Por qué:** El código de producto es público; el de la asesora identifica a una persona. La opción (b) aporta poco frente a su complejidad.
- **Consecuencias y trade-offs:** La líder digita el código de memoria o del catálogo físico; el formato automático y el 404 del servidor evitan errores de forma.
- **Dónde se ve:** `frontend/src/utils/validacion.ts` (`formatoAsesora`), `FormularioPedido.tsx`.

### D-28 Cómo se ve la cola sin conexión
- **Tema:** diseño
- **Contexto:** Con la cola de D-21 la líder puede tener varios pedidos sin registrar mientras sigue digitando. El incidente de la v1 fue justo eso: pedidos que parecían guardados y no lo estaban. La líder debe saber en todo momento qué falta y qué falló.
- **Alternativas consideradas:** (a) Solo un mensaje "sin conexión" en el formulario: no dice cuántos ni cuáles pedidos faltan. (b) Notificaciones emergentes que se cierran solas: se pierden en el ruido del cierre. (c) Un apartado fijo con cada pedido y su estado, más avisos que se mantienen mientras haya algo pendiente.
- **Decisión:** (c):
  - El apartado "Pedidos sin enviar" lista cada pedido con su estado: "Pendiente — NO registrado", "Enviando…" o "Rechazado" con el motivo.
  - El encabezado, fijo arriba, muestra "N pedidos sin enviar" y lleva al apartado; así se ve aunque la líder esté abajo en el listado.
  - Al encolar, un aviso confirma que el pedido quedó en la cola; se quita cuando ya no hay pendientes.
  - Si un pedido se rechaza al volver la señal (asesora inexistente, sin cupo, producto fuera del catálogo), sale una alerta roja arriba del formulario con la asesora y el motivo, y queda hasta que se corrija o se elimine.
  - **Corregir** lleva el pedido al formulario con el error en su campo; **Eliminar** pide confirmar en una ventana modal con Cancelar enfocado.
  - Los registrados al volver la señal se listan con campaña, ganancia y valor a pagar para que la líder se los comunique a la asesora.
- **Por qué:** Ningún pedido queda en un estado ambiguo y nada depende de que la líder recuerde qué digitó sin señal.
- **Consecuencias y trade-offs:** Más elementos en pantalla durante una caída de señal; desaparecen solos cuando la cola se vacía.
- **Dónde se ve:** `ColaPendientes.tsx`, `AlertaRechazos.tsx`, `ConfirmarEliminacion.tsx`, `App.tsx` (contador), `utils/rechazo.ts`, pruebas del cliente.

## Qué probé y qué no

**Probé (automático, `npm test`):**
- Las siete solicitudes del 19 de noviembre en orden, con ganancia, valor a pagar, deuda resultante, el rechazo por cupo de S6, la repetición de S1 en S7 y los totales del listado.
- Bordes: formato de asesora; 0, 1, 30 y 31 líneas; cantidad 0, 1,5, 24 y 25; producto vacío o fuera del catálogo; falta de clave o clave no UUID; asesora inexistente y de otra zona (misma respuesta); gerente no registra; sin token; cada líder ve su zona; clave con otro cuerpo; vencimiento de 24 h; cambio de campaña en 23:59:59 / 00:00; parámetros del listado; paginación; `no-store` y ausencia de cupo y deuda; inmutabilidad en la base.
- Concurrencia: 12 pedidos simultáneos de una asesora y 8 reenvíos simultáneos con la misma clave.
- Cliente: cola sin señal (los pedidos quedan pendientes, se puede seguir registrando y eliminar; al volver la señal se envían en orden con la misma clave; eliminar pide confirmación en una ventana; un rechazo muestra una alerta con el motivo y se puede corregir; el encabezado cuenta los pendientes; se pide confirmar antes de cerrar la página), validación con las mismas reglas, errores del servidor en el campo correcto, confirmación con campaña, ganancia y valor a pagar, clave nueva para un pedido nuevo, nada en `localStorage`/`sessionStorage`, gerente sin formulario, totales, y axe sin violaciones (WCAG 2.0, 2.1 y 2.2 A/AA).

**Medí (`npm run test:rendimiento`):** GET p95 = 2,5 ms con 2.000.000 de pedidos; POST p95 = 114 ms con 50 concurrentes (500 solicitudes).

**Probé a mano:** registro de S1 en el navegador a 360 × 800 contra la API (error del producto 99999 en la línea 2 y luego ganancia de $128.640 y valor a pagar de $306.160).

**No probé:**
- Contraste de color y navegación con lector de pantalla real (axe en jsdom no evalúa contraste; los colores se eligieron con contraste alto).
- Edge, Firefox y un Android real.
- Rendimiento con SQL Server y red real.
- El límite de 30 por minuto (es configuración de ASP.NET; en pruebas se sube para no interferir).

## Lo que dejé fuera y por qué

- **Migraciones de EF Core:** `EnsureCreated` basta para correr local; en producción se generan migraciones para SQL Server.
- **Endpoint de catálogo o de campañas:** el contrato dice que solo hay dos endpoints, y el catálogo en el celular fue parte del incidente.
- **Swagger, Docker y despliegue:** no se piden.
- **Pruebas E2E con navegador real (Playwright).**

## Si tuviera más tiempo

1. SQL Server con migraciones y una prueba de carga con k6 simulando el cierre.
2. Entra ID real (D-14) y cupo centralizado con el sistema comercial (RIESGOS R4 y R5).
3. Campañas, catálogo y escala desde configuración en vez de código.
4. Playwright + axe en Chrome, Edge y Firefox, y prueba en un Android de gama baja.
