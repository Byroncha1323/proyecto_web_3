# API REST de control agrícola de piña

Proyecto ITI621 para administrar fincas, lotes, secciones, distribución de hectáreas, etapas productivas, unidades sembradas e historial. Incluye reportes, autenticación por tokens, permisos y límites de solicitudes. Implementado con PHP, Laravel 13, Eloquent y SQLite.

## Requisitos

- PHP 8.3 o superior, con PDO SQLite, mbstring, OpenSSL, XML, DOM, cURL, fileinfo y las extensiones habituales de Laravel.
- Composer 2.
- Bruno o curl para consumir la API.

Esta entrega es una API REST implementada en PHP y Laravel. Se utiliza mediante solicitudes HTTP. La ruta raíz muestra información del servicio y `/api/health` confirma que Laravel está activo.

## Instalar y correr

Abrir una terminal en la carpeta del proyecto:

```bash
composer install
cp .env.example .env
php artisan key:generate
php -r "file_exists('database/laravel.sqlite') || touch('database/laravel.sqlite');"
php artisan migrate --seed
php artisan serve --host=127.0.0.1 --port=3000
```

Si ya tienes el `.env` de Laravel configurado, conserva ese archivo y omite copiarlo y generar otra clave. En esta copia del proyecto esos pasos ya se realizaron. Si el puerto 3000 está ocupado, detén el otro servidor con `Ctrl+C` o selecciona otro puerto.

En Windows PowerShell, sustituir `cp .env.example .env` por:

```powershell
Copy-Item .env.example .env
```

Abrir **http://localhost:3000/api/health**. Debe devolver `"ok": true` y `"framework": "Laravel"`. Mantener la terminal abierta y usar otra para las solicitudes. Detener con `Ctrl+C`. También puede iniciarse con `composer run dev`.

## Configuración

| Variable | Valor inicial | Uso |
|---|---|---|
| `APP_KEY` | Se genera con Artisan | Clave de la aplicación y firma JWT cuando no se define otra |
| `APP_URL` | `http://localhost:3000` | URL base |
| `DB_CONNECTION` | `sqlite` | Motor de datos |
| `DB_DATABASE` | `database/laravel.sqlite` | Base nueva de Laravel, relativa a la raíz del proyecto |
| `JWT_SECRET` | Vacío | Si se define, clave propia para JWT (al menos 32 caracteres) |
| `JWT_TTL` | `480` | Vigencia del token en minutos |
| `RATE_LIMIT_WINDOW_SECONDS` | `60` | Ventana de solicitudes en segundos |
| `RATE_LIMIT_MAX_REQUESTS` | `100` | Solicitudes por usuario durante la ventana |
| `AUTH_RATE_LIMIT_MAX_REQUESTS` | `20` | Intentos de login por IP durante la ventana |

Después de modificar `.env`, ejecutar `php artisan config:clear` y reiniciar Artisan. Si el puerto está ocupado, cambiar `--port=3000` y ajustar también `APP_URL` y `baseUrl` en Bruno. SQLite no necesita un servidor externo.

Los datos se guardan en `database/laravel.sqlite`. El seeder carga la demostración cuando la base está vacía y no modifica registros cuando ya hay usuarios o fincas.

## Revisión del enunciado

Se revisó el documento **ITI621 Proyecto 01.docx**: requiere una API REST con los RF-01 a RF-06, autenticación por tokens, autorización, límites de solicitudes y seis entregables. No solicita una interfaz gráfica ni especifica un motor de base de datos. El texto no menciona Laravel; bajo “Endpoints esperados” contiene una referencia a JSON Server. Esta implementación utiliza Laravel según la indicación posterior del docente comunicada por el estudiante, sin requerir otro servidor de API.

La correspondencia de cada requisito con sus rutas, reglas, pruebas y entregables está en el [documento técnico](docs/DOCUMENTO_TECNICO.md#cobertura-del-enunciado). Los 14 endpoints de ejemplo del documento están implementados. La defensa vale 50 de los 100 puntos y corresponde a la presentación del estudiante; la implementación y las pruebas no sustituyen esa evaluación.

## Usuarios y permisos

La base nueva incluye estos usuarios de demostración:

| Rol | Correo | Contraseña | Permisos |
|---|---|---|---|
| ADMIN | `admin@pinaagro.cr` | `Admin123!` | Todas las operaciones |
| OPERADOR | `operador@pinaagro.cr` | `Operador123!` | Consultar y crear/actualizar lotes, secciones, áreas y unidades/cambios de etapa |
| CONSULTA | `consulta@pinaagro.cr` | `Consulta123!` | Consultar recursos y reportes |

Solo ADMIN administra fincas, catálogo de etapas y usuarios, y ejecuta eliminaciones lógicas. El login devuelve `data.token`. Enviar el token en cada solicitud de negocio con `Authorization: Bearer <token>`. Si expira, iniciar sesión nuevamente.

## Probar con Bruno

1. Ejecutar la API con `php artisan serve --port=3000`.
2. En Bruno, seleccionar **Open Collection** y abrir la carpeta `bruno` de este proyecto.
3. Seleccionar el entorno **Local**. Si cambió el puerto, modificar `baseUrl`.
4. Ejecutar `01-Auth/02-Login-Admin`. Guarda automáticamente el JWT en `token`.
5. Ejecutar las consultas de fincas, lotes, secciones, etapas y `06-Reportes`.
6. Para probar permisos, ejecutar Login Consulta (guarda `tokenConsulta`) y las solicitudes de `07-Seguridad`: se esperan `401` sin token y `403` sin permisos. Login Operador guarda `tokenOperador`; para usarlo en otras solicitudes puede copiarse a `token`, y luego volver a ejecutar Login Admin.

Los ejemplos de creación y actualización usan variables para capturar los identificadores nuevos; ejecutar primero la solicitud que crea el recurso. Los DELETE deben ejecutarse al terminar las consultas de ese recurso. Para repetir toda la demostración desde sus datos originales, detener la API, ejecutar `php artisan migrate:fresh --seed` y arrancarla de nuevo. Las creaciones repetidas pueden devolver `409` por códigos duplicados. La prueba de cambio de etapa debe ejecutarse una vez por reinicio o con otra etapa válida.

## Ejemplo completo con curl

En Bash (Linux/macOS), con la API activa, iniciar sesión y guardar el token:

```bash
TOKEN=$(curl -s http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@pinaagro.cr","password":"Admin123!"}' \
  | php -r 'echo json_decode(stream_get_contents(STDIN), true)["data"]["token"];')

curl http://localhost:3000/api/fincas/1/resumen -H "Authorization: Bearer $TOKEN"
curl http://localhost:3000/api/reportes/areas-por-finca -H "Authorization: Bearer $TOKEN"
```

Crear una sección de 2 ha en el lote 1 (en una base recién inicializada hay capacidad):

```bash
curl -X POST http://localhost:3000/api/secciones \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"lote_id":1,"codigo":"SEC-DEMO","nombre":"Sección demostración","area_total_ha":2}'
```

Anotar `data.id` y reemplazar `ID_SECCION` en las siguientes solicitudes. Distribuir esas 2 ha sin duplicarlas:

```bash
curl -X PATCH http://localhost:3000/api/secciones/ID_SECCION/areas \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"area_sin_preparar_ha":0.2,"area_preparada_ha":0.3,"area_sembrada_ha":1,"area_disponible_ha":0.5}'
```

Registrar una unidad sobre la hectárea ya sembrada, sustituyendo también el identificador dentro del JSON:

```bash
curl -X POST http://localhost:3000/api/unidades-productivas \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"seccion_id":ID_SECCION,"codigo":"UP-DEMO","area_sembrada_ha":1,"etapa_actual_id":2,"fecha_siembra":"2026-11-01"}'
```

Anotar el `data.id` de la unidad y reemplazar `ID_UNIDAD`:

```bash
curl -X PATCH http://localhost:3000/api/unidades-productivas/ID_UNIDAD/etapa \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"etapa_id":3,"fecha_cambio":"2026-11-15","observaciones":"Inicio del desarrollo vegetativo"}'
curl http://localhost:3000/api/unidades-productivas/ID_UNIDAD/historial -H "Authorization: Bearer $TOKEN"
curl http://localhost:3000/api/secciones/ID_SECCION/etapa-actual -H "Authorization: Bearer $TOKEN"
curl http://localhost:3000/api/reportes/produccion-por-etapa -H "Authorization: Bearer $TOKEN"
```

En PowerShell se puede usar Bruno para el mismo flujo o `Invoke-RestMethod`; los ejemplos anteriores usan sintaxis Bash.

## Comandos y pruebas

| Comando | Resultado |
|---|---|
| `composer install` | Instala versiones fijadas en `composer.lock` |
| `php artisan migrate --seed` | Crea tablas y carga datos de demostración si la base está vacía |
| `php artisan serve --port=3000` | Inicia la API Laravel |
| `php artisan route:list --path=api` | Lista las rutas REST |
| `php artisan migrate:fresh --seed` | **Elimina las tablas de la base configurada** y restaura la demostración |
| `php artisan test` | Ejecuta pruebas PHPUnit con SQLite en memoria |
| `composer test` | Limpia configuración y ejecuta las pruebas |

Las pruebas comprueban CRUD, reglas de negocio, transacciones de historial, datos agregados, tokens, roles y límites. No modifican la base local. En datos semilla: 4 secciones, 72 ha en secciones, 7 ha sin preparar, 9 preparadas, 18 sembradas y 38 disponibles. La producción se reparte en 5 ha en etapa 3, 10 en etapa 4 y 3 en etapa 6. Los reportes excluyen jerarquías inactivas.

Si aparece `401`, verificar token o repetir login. `403` indica falta de permisos. `400` indica validación o distribución inválida. `404` indica ruta o recurso inexistente. `409` indica duplicado o conflicto. Con `429`, esperar `Retry-After`. Si aparece `could not find driver`, habilitar PDO SQLite en el PHP usado por la terminal. Si aparece `No application encryption key`, ejecutar `php artisan key:generate`.

## Entregables y cobertura funcional conservada

| Función | Implementación Laravel |
|---|---|
| RF-01 Fincas, RF-02 Lotes | `AgricolaController`, `AgricolaService`, modelos `Finca` y `Lote` |
| RF-03 Secciones y RF-04 Áreas | `AgricolaService`, modelo `Seccion` |
| RF-05 Etapas, unidades e historial | `UnidadService`, `AgricolaService`, modelos y transacciones |
| RF-06 Reportes | `ReporteService` |
| Rutas REST | `routes/api.php` |
| Tokens, permisos y límites | `AuthController`, `app/Http/Middleware`, `config/agro.php` |
| Base de datos | `database/migrations`, `database/seeders`, `database/demo.json` |
| Diagrama entidad relación | [diagrama_er.md](docs/diagrama_er.md), [vista gráfica](docs/diagrama_er.svg) |
| Documentación de endpoints | [DOCUMENTACION_ENDPOINTS.md](docs/DOCUMENTACION_ENDPOINTS.md) |
| Colección HTTP | [bruno](bruno) |
| Decisiones y reglas | [DOCUMENTO_TECNICO.md](docs/DOCUMENTO_TECNICO.md) |
| Pruebas | `tests/Feature/AgricolaTest.php`, `tests/Feature/BrunoCollectionTest.php` |

Para preparar la defensa, usar la [guía de Laravel](docs/GUIA_ESTUDIO_DEFENSA_LARAVEL.docx). La prueba `BrunoCollectionTest` ejecuta las solicitudes reales de la colección en su orden y comprueba los códigos HTTP esperados, usando una base aislada en memoria.
