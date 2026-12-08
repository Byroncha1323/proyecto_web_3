# Documento técnico

La API administra fincas, lotes, secciones, áreas y etapas del cultivo de piña. Los seis requisitos funcionales del enunciado se implementan en rutas REST con persistencia SQLite, autenticación mediante Laravel Sanctum, autorización por rol y limitación de solicitudes.

## Arquitectura y persistencia

![Arquitectura Laravel y seguridad](diagrama_arquitectura.svg)

La implementación utiliza Laravel 13, Laravel Sanctum y PHP 8.3 o superior. `bootstrap/app.php` registra rutas, middleware y errores; `routes/api.php` define el contrato REST; los controladores reciben solicitudes; `app/Services` concentra reglas de negocio y reportes. Eloquent representa las siete entidades de negocio (con `HasApiTokens` en `Usuario`) y oculta los hashes de contraseñas. Query Builder utiliza parámetros para filtros y valores.

El documento ITI621 Proyecto 01.docx define una API REST con los requisitos RF-01 a RF-06, seguridad y entregables. Esta implementación utiliza **PHP, Laravel 13, Laravel Sanctum y SQLite** (`database/laravel.sqlite`) como única plataforma de backend y persistencia, conservando todas las rutas y el comportamiento de los 14 endpoints esperados del enunciado.

Las migraciones de `database/migrations` crean las tablas y sus relaciones; `DatabaseSeeder` carga usuarios con bcrypt y `database/demo.json`. El seeder no repuebla ni modifica una base con usuarios o fincas existentes. Se utiliza SQLite en `database/laravel.sqlite`. Las migraciones usan Schema Builder; otros motores requieren configurar su conexión y verificarlos antes de usarlos. `php artisan migrate:fresh --seed` elimina las tablas de la conexión configurada y debe reservarse para reiniciar la demostración.

## Jerarquía y eliminación lógica

Cada lote pertenece a una finca, cada sección a un lote y cada unidad productiva a una sección. Los códigos de lotes, secciones y unidades son únicos dentro de su padre. Los servicios rechazan referencias inexistentes, códigos duplicados y exceso de capacidad: lotes activos dentro del área de finca y secciones activas dentro del área de lote. Tampoco se puede reducir el área del padre por debajo de la asignada.

Eliminar una finca, lote o sección cambia su estado; conserva los datos y el historial. Los reportes globales excluyen una sección cuando ella, su lote o su finca están inactivos. No se borran descendientes en cascada. Las consultas por identificador conservan acceso a registros desactivados para trazabilidad.

## Distribución de áreas

Cada superficie se registra en una sola categoría:

- `area_sin_preparar_ha`: terreno incorporado al control productivo pendiente de preparación.
- `area_preparada_ha`: preparado sin siembra.
- `area_sembrada_ha`: efectivamente sembrado.
- `area_disponible_ha`: reserva sin incorporar al proceso, sin preparación ni siembra.

La distinción entre sin preparar y disponible resuelve las dos categorías similares del enunciado sin sumarlas dos veces. Las cuatro áreas son no negativas y su suma no supera `area_total_ha`. Se permiten superficies todavía sin clasificar porque el enunciado exige suma menor o igual al total; se exponen como `area_sin_clasificar_ha` en la consulta de sección. Se redondea a cuatro decimales. Crear una sección sin distribución asigna todo a disponible. En PATCH los campos omitidos conservan su valor: al trasladar área entre categorías deben enviarse ambos valores.

El estado de utilización se calcula con la distribución: un solo tipo positivo produce su condición, varios producen `MIXTA` y una sección desactivada produce `INACTIVA`. El área sembrada no puede bajar de la suma de unidades activas. Una sección sin siembra no aparece en producción.

## Etapas e historial

El catálogo contiene las nueve etapas de referencia y se administra por endpoints. Las unidades permiten superficies de una misma sección con distintas fechas de siembra y etapas. Para asociar una etapa se registra una unidad sobre área ya sembrada; si toda la sección tiene la misma etapa basta una unidad que abarque esa superficie. La suma de unidades activas no supera la superficie sembrada de la sección.

Crear una unidad inserta su primer historial en una transacción. Cambiar de etapa cierra el registro vigente con fecha final y estado `FINALIZADA`, crea otro `ACTIVA` y actualiza la unidad dentro de una única transacción. Cualquier error revierte todas las operaciones. Las fechas tienen formato `YYYY-MM-DD`, deben existir en el calendario y el cambio no puede preceder al inicio vigente. Se registran observaciones, usuario y fechas. La sección permite consultar las etapas de todas sus unidades y su historial conjunto. Las etapas en uso por unidades activas no se pueden desactivar mediante DELETE ni PATCH/PUT.

```mermaid
sequenceDiagram
    participant C as Cliente
    participant R as AgricolaController
    participant S as UnidadService
    participant DB as SQLite
    C->>R: PATCH /api/unidades-productivas/{id}/etapa
    R->>S: change(id, data, userId)
    S->>DB: Validar jerarquía, etapa y fecha
    S->>DB: DB::transaction
    S->>DB: Cerrar historial vigente
    S->>DB: Insertar nuevo historial
    S->>DB: Actualizar etapa de unidad
    S->>DB: Confirmar o revertir todas las escrituras
    S-->>R: Unidad actualizada
    R-->>C: 200 JSON
```

## Reportes

RF-06 ofrece resumen general y distribución por finca, lote, sección y etapa. Los totales de preparación, siembra, pendientes y disponibilidad proceden de las secciones activas de jerarquías activas, sumadas una sola vez. El área total del resumen general es la superficie de secciones incluidas; no debe confundirse con la superficie completa de las fincas. Los reportes por finca y lote muestran tanto el área física del padre como el área de sus secciones. Una finca o lote activo sin secciones aparece con ceros.

La producción por etapa suma áreas de unidades y cuenta secciones distintas por etapa. Una sección con dos etapas aparece una vez en cada etapa; esas cantidades de secciones no se suman para obtener un total global distinto. Las superficies sembradas aún sin unidad están en el reporte de áreas, pero no tienen etapa asignada y no se atribuyen a ninguna etapa.

## Autenticación, autorización y consumo

El login valida contraseña bcrypt y emite un token personal de **Laravel Sanctum** (`personal_access_tokens`) con caducidad configurable en `SANCTUM_TOKEN_EXPIRATION` (minutos). `auth:sanctum` valida el token Bearer y su expiración, y `EnsureActiveUser` verifica que el usuario esté activo (`401`). `Role` verifica roles (`403`). ADMIN administra todo; OPERADOR gestiona lotes, secciones, áreas y unidades; CONSULTA solo consulta. Todas las rutas de negocio requieren token y `/api/auth/logout` permite revocar el token actual.

El límite de las rutas de negocio usa el usuario autenticado. El login tiene un límite adicional por IP. Los límites usan el RateLimiter de Laravel y caché de archivos (caché en memoria en las pruebas). Los valores se configuran en `.env`; al excederlos se devuelve `429` con encabezados de límite y reintento. Los errores de validación, inexistencia y conflicto devuelven `400`, `404` y `409` respectivamente.

## Verificación y ejecución

[README.md](../README.md) describe instalación, variables, arranque, ejemplos y uso de Bruno. `php artisan test` ejecuta los archivos de `tests/Feature` con el kernel HTTP de Laravel y bases SQLite en memoria, sin modificar la base de uso local. Las pruebas verifican CRUD, capacidades, distribución, subdivisiones, transacciones de historial, filtros, agregados conocidos, exclusión de inactivos, tokens, permisos y respuesta `429`.

## Cobertura del enunciado

Fuente revisada: **ITI621 Proyecto 01.docx**, apartados de alcance funcional, RF-01 a RF-06, endpoints esperados, requisitos no funcionales, entregables y evaluación. La tabla identifica la implementación de cada grupo de operaciones; los identificadores de las rutas son variables.

| Requisito | Operaciones y evidencia |
|---|---|
| RF-01 Fincas | POST/GET `/api/fincas`, GET/PUT/PATCH/DELETE `/api/fincas/{id}` y GET `/api/fincas/{id}/lotes`. Almacena identificador, código, nombre, ubicación, hectáreas, estado y fecha. DELETE conserva el registro. |
| RF-02 Lotes | POST `/api/fincas/{id}/lotes` o `/api/lotes`, GET `/api/lotes`, GET/PUT/PATCH/DELETE `/api/lotes/{id}`, GET `/api/lotes/{id}/secciones`. Guarda pertenencia a finca y valida capacidad. |
| RF-03 Secciones | POST/GET `/api/secciones`, GET/PUT/PATCH/DELETE `/api/secciones/{id}`, GET `/api/secciones/{id}/areas` y filtros `condicion`, `fincaId`, `loteId`. Incluye estado de utilización y fecha. |
| RF-04 Áreas | PATCH `/api/secciones/{id}/areas`; GET de distribución y subrutas `total`, `sin-preparar`, `preparada`, `sembrada`, `disponible`. GET `/api/lotes/{id}/resumen` y `/api/fincas/{id}/resumen` consolidan hectáreas. La suma clasificada nunca supera el total por las operaciones de la API. |
| RF-05 Catálogo | POST/GET `/api/etapas-productivas`, GET/PUT/PATCH `/api/etapas-productivas/{id}` y DELETE para desactivar. Incluye las nueve etapas de referencia. |
| RF-05 Asignación y evolución | POST `/api/unidades-productivas` asocia una etapa a una superficie ya sembrada. PATCH `/api/unidades-productivas/{id}/etapa` cambia la etapa de esa superficie dentro de su sección. Para una sección uniforme se usa una unidad; para siembras distintas se gestionan unidades independientes. GET de etapa actual e historial existe tanto en unidades como en secciones. GET `/api/etapas-productivas/{id}/secciones` consulta secciones por etapa. Cada historial conserva sección, etapa, inicio, fin, observaciones y estado. |
| RF-06 Consolidación | GET de resumen por finca, reportes por lote y sección; `/api/reportes/resumen-general` devuelve totales preparados, sembrados, sin preparar y disponibles. `/api/reportes/produccion-por-etapa` devuelve cantidad de secciones distintas y hectáreas por etapa. |
| Seguridad | Tokens personales con Laravel Sanctum (`auth:sanctum`) + `EnsureActiveUser` verifican identidad y devuelven 401. `Role` autoriza ADMIN/OPERADOR/CONSULTA y devuelve 403. Las rutas que modifican datos requieren ambos controles. Login por IP y rutas de negocio por usuario tienen límites y respuesta 429 con `Retry-After`. |
| Pruebas de calidad | `AgricolaTest` verifica reglas agrícolas, CRUD, historial, rollback real ante fallo de escritura, agregados, precisión decimal, autenticación, roles, expiración y límites. `BrunoCollectionTest` ejecuta en orden los ejemplos de Bruno y verifica sus respuestas contra Laravel. |

Los ejemplos de endpoints del enunciado están presentes en `routes/api.php`: creación y consulta de fincas, resumen de finca, creación de lote en finca, secciones de lote, creación de sección, PATCH y GET de áreas, creación de etapa y unidad, cambio de etapa, historial y los dos reportes consolidados. Los endpoints adicionales completan las operaciones CRUD y consultas de los RF.

## Entregables y evaluación

| Entregable solicitado | Ubicación |
|---|---|
| Código fuente completo | `app`, `routes`, `bootstrap`, `config`, `public`, `artisan`, `composer.json` y `composer.lock` |
| Mecanismo de creación de base | `database/migrations`, `database/seeders/DatabaseSeeder.php`, `database/demo.json`; comando `php artisan migrate --seed` |
| Diagrama entidad relación | `docs/diagrama_er.md`, con las siete entidades, claves y relaciones |
| Documentación de endpoints | `docs/DOCUMENTACION_ENDPOINTS.md`, con métodos, rutas, permisos, cuerpos y respuestas |
| Colección HTTP | Carpeta `bruno`, entorno Local y solicitudes de autenticación, módulos y seguridad |
| Documento técnico | Este documento; arquitectura, decisiones, validaciones e historial |

La rúbrica asigna 30 puntos al código, 10 al diagrama, 5 a endpoints, 2.5 a la colección, 2.5 al documento técnico y 50 a la defensa. Estos archivos permiten revisar la entrega técnica. La nota de defensa depende de la demostración y explicación del estudiante. La guía `GUIA_ESTUDIO_DEFENSA_LARAVEL.docx` sirve para prepararla y no reemplaza un entregable técnico.
