# API REST de control agrícola de piña

Proyecto ITI621 para administrar fincas, lotes, secciones, distribución de hectáreas, etapas productivas, unidades sembradas e historial. Incluye reportes, autenticación por tokens, permisos y límites de solicitudes. Implementado con Node.js, Express y SQLite.

## Requisitos

- Node.js 22.13 o superior (recomendado Node.js 24). Se utiliza `node:sqlite` nativo.
- npm, incluido con Node.js.
- Bruno para abrir la colección de solicitudes, o curl para los ejemplos.

No se necesita instalar un servidor de base de datos. Esta entrega es una API; se utiliza mediante solicitudes HTTP.

## Instalar y correr

Abrir una terminal en la carpeta del proyecto:

```bash
npm ci
cp .env.example .env
npm run db:init
npm start
```

En Windows PowerShell, sustituir `cp .env.example .env` por:

```powershell
Copy-Item .env.example .env
```

La API queda en `http://localhost:3000`. Comprobar desde el navegador o la terminal:

```bash
curl http://localhost:3000/api/health
```

Debe devolver `200` con `"ok": true`. Mantener esa terminal abierta y usar otra para las solicitudes. Detener con `Ctrl+C`. `npm start` también inicializa automáticamente la base si es nueva, por lo que `db:init` es opcional.

## Configuración

El archivo `.env` se crea desde `.env.example`:

| Variable | Valor inicial | Uso |
|---|---|---|
| `PORT` | `3000` | Puerto HTTP |
| `NODE_ENV` | `development` | Entorno de ejecución |
| `JWT_SECRET` | Clave de ejemplo | Firma de tokens; sustituir por una clave propia |
| `JWT_EXPIRES_IN` | `8h` | Vigencia del token |
| `DB_PATH` | `./database/pina_agro.db` | Archivo SQLite, relativo a la carpeta desde donde se ejecuta |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Ventana de solicitudes en milisegundos |
| `RATE_LIMIT_MAX_REQUESTS` | `100` | Solicitudes por usuario o IP durante la ventana |
| `AUTH_RATE_LIMIT_MAX_REQUESTS` | `20` | Intentos de login por IP durante la ventana |

Reiniciar la API después de modificar `.env`. Si el puerto está ocupado, cambiar `PORT` y ajustar también `baseUrl` en Bruno.

## Usuarios y permisos

La base nueva incluye estos usuarios de demostración:

| Rol | Correo | Contraseña | Permisos |
|---|---|---|---|
| ADMIN | `admin@pinaagro.cr` | `Admin123!` | Todas las operaciones |
| OPERADOR | `operador@pinaagro.cr` | `Operador123!` | Consultar y crear/actualizar lotes, secciones, áreas y unidades/cambios de etapa |
| CONSULTA | `consulta@pinaagro.cr` | `Consulta123!` | Consultar recursos y reportes |

Solo ADMIN administra fincas, catálogo de etapas y usuarios, y ejecuta eliminaciones lógicas. El login devuelve `data.token`. Enviar el token en cada solicitud de negocio con `Authorization: Bearer <token>`. Si expira, iniciar sesión nuevamente.

## Probar con Bruno

1. Ejecutar la API con `npm start`.
2. En Bruno, seleccionar **Open Collection** y abrir la carpeta `bruno` de este proyecto.
3. Seleccionar el entorno **Local**. Si cambió el puerto, modificar `baseUrl`.
4. Ejecutar `01-Auth/02-Login-Admin`. Guarda automáticamente el JWT en `token`.
5. Ejecutar las consultas de fincas, lotes, secciones, etapas y `06-Reportes`.
6. Para probar permisos, ejecutar Login Consulta (guarda `tokenConsulta`) y las solicitudes de `07-Seguridad`: se esperan `401` sin token y `403` sin permisos. Login Operador guarda `tokenOperador`; para usarlo en otras solicitudes puede copiarse a `token`, y luego volver a ejecutar Login Admin.

Los ejemplos de creación y actualización usan variables para capturar los identificadores nuevos; ejecutar primero la solicitud que crea el recurso. Los DELETE deben ejecutarse al terminar las consultas de ese recurso. Para repetir toda la demostración desde sus datos originales, detener la API, ejecutar `npm run db:reset` y arrancarla de nuevo. Las creaciones repetidas pueden devolver `409` por códigos duplicados. La prueba de cambio de etapa debe ejecutarse una vez por reinicio o con otra etapa válida.

## Ejemplo completo con curl

En Bash (Linux/macOS), con la API activa, iniciar sesión y guardar el token:

```bash
TOKEN=$(curl -s http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@pinaagro.cr","password":"Admin123!"}' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).data.token')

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
| `npm start` | Inicializa la base e inicia la API |
| `npm run dev` | Inicia con recarga automática |
| `npm run db:init` | Crea esquema y datos iniciales si corresponde |
| `npm run db:reset` | **Elimina los datos de DB_PATH** y restaura la demostración; detener antes la API |
| `npm test` | Ejecuta todas las pruebas en bases en memoria, sin necesitar la API activa |

Las pruebas comprueban funcionamiento, reglas de negocio, seguridad y rate limiting. Deben terminar sin fallos. En datos semilla: 4 secciones, 72 ha en secciones, 7 ha sin preparar, 9 preparadas, 18 sembradas y 38 disponibles. La producción se reparte en 5 ha en etapa 3, 10 en etapa 4 y 3 en etapa 6. Los reportes excluyen jerarquías inactivas.

Si aparece `401`, verificar token o repetir login. `403` indica falta de permisos. `400` indica datos o distribución inválidos. `404` indica un recurso inexistente. `409` indica un duplicado o conflicto. Con `429`, esperar el tiempo indicado por `Retry-After`. Si falta `node:sqlite`, actualizar Node.js a la versión indicada.

## Entregables y cobertura del enunciado

| Requisito o entregable | Ubicación |
|---|---|
| RF-01 Fincas | `src/routes/fincas.routes.js`, `src/services/fincas.service.js` |
| RF-02 Lotes | `src/routes/lotes.routes.js`, `src/services/lotes.service.js` |
| RF-03 Secciones y RF-04 Áreas | `src/routes/secciones.routes.js`, `src/services/secciones.service.js` |
| RF-05 Etapas, unidades e historial | `src/routes/etapas.routes.js`, `src/routes/unidades.routes.js` y sus servicios |
| RF-06 Reportes | `src/routes/reportes.routes.js`, `src/services/reportes.service.js` |
| Tokens, permisos y límites | `src/routes/auth.routes.js`, `src/middlewares` |
| Creación de base de datos | [schema.sql](database/schema.sql), [seed.sql](database/seed.sql), `src/db` |
| Diagrama entidad relación | [diagrama_er.md](docs/diagrama_er.md), [diagrama_er.svg](docs/diagrama_er.svg) |
| Documentación de endpoints | [DOCUMENTACION_ENDPOINTS.md](docs/DOCUMENTACION_ENDPOINTS.md) |
| Colección de solicitudes | [bruno](bruno) |
| Decisiones, arquitectura y reglas de negocio | [DOCUMENTO_TECNICO.md](docs/DOCUMENTO_TECNICO.md), [diagrama_arquitectura.svg](docs/diagrama_arquitectura.svg) |
| Pruebas de calidad | `tests/*.test.js` |

La defensa indicada en la evaluación corresponde a la presentación del estudiante. El documento técnico y el flujo anterior sirven para preparar la explicación del proyecto.
