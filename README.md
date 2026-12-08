# API REST — Sistema de Control Agrícola de Piña

![PHP](https://img.shields.io/badge/PHP-8.3%2B-777BB4?logo=php&logoColor=white)
![Laravel](https://img.shields.io/badge/Laravel-13-FF2D20?logo=laravel&logoColor=white)
![Sanctum](https://img.shields.io/badge/Auth-Laravel%20Sanctum-0EA5E9)
![SQLite](https://img.shields.io/badge/Database-SQLite-003B57?logo=sqlite&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-PHPUnit-16A34A)

API REST desarrollada en **PHP 8.3+, Laravel 13, Laravel Sanctum y SQLite** para el proyecto **ITI621**, orientada a la administración integral de fincas productoras de piña, lotes, secciones, distribución exacta de áreas en hectáreas, catálogo de etapas productivas, unidades productivas sembradas, historial cronológico y reportes consolidados.

---

## Arquitectura del sistema

![Arquitectura Laravel y Sanctum](docs/diagrama_arquitectura.svg)

El backend sigue una arquitectura por capas sobre Laravel:

- **Enrutamiento y middleware** (`routes/api.php`, `bootstrap/app.php`): autenticación mediante **Laravel Sanctum** (`auth:sanctum`), verificación de usuario activo (`EnsureActiveUser`), autorización basada en roles (`Role`: `ADMIN`, `OPERADOR`, `CONSULTA`) y limitación de consumo (`ApiLimit`).
- **Controladores** (`app/Http/Controllers/`): `AuthController` y `AgricolaController` reciben las solicitudes HTTP y estandarizan las respuestas JSON (`ok`, `message`, `total`, `data`, `error`).
- **Servicios de dominio** (`app/Services/`): `AgricolaService`, `UnidadService`, `ReporteService` y `Rules` encapsulan las reglas de negocio, validaciones de capacidad jerárquica, exclusión mutua de áreas y transacciones atómicas (`DB::transaction`).
- **Modelos y persistencia** (`app/Models/`, `database/`): Eloquent ORM + SQLite (`database/laravel.sqlite`) con integridad referencial activada (`PRAGMA foreign_keys = ON`).

---

## Estructura del repositorio

```text
├── app/
│   ├── Exceptions/ApiException.php
│   ├── Http/
│   │   ├── Controllers/          # AuthController, AgricolaController
│   │   └── Middleware/           # EnsureActiveUser, Role, ApiLimit
│   ├── Models/                   # Usuario (HasApiTokens), Finca, Lote, Seccion, EtapaProductiva, UnidadProductiva, HistorialEtapa
│   └── Services/                 # AgricolaService, UnidadService, ReporteService, Rules
├── bruno/                        # Colección HTTP ordenada (01-Auth a 07-Seguridad) + entorno Local
├── config/                       # agro.php, auth.php, sanctum.php, database.php
├── database/
│   ├── migrations/               # Esquema agrícola + personal_access_tokens (Sanctum)
│   ├── seeders/DatabaseSeeder.php
│   ├── demo.json                 # Datos iniciales de demostración
│   ├── schema.sql                # Script SQL equivalente del esquema SQLite
│   └── seed.sql                  # Script SQL de datos de referencia
├── docs/
│   ├── DOCUMENTACION_ENDPOINTS.md
│   ├── DOCUMENTO_TECNICO.md
│   ├── GUIA_ESTUDIO_DEFENSA_LARAVEL.docx
│   ├── diagrama_arquitectura.svg
│   ├── diagrama_er.md
│   └── diagrama_er.svg
├── routes/api.php                # Contrato REST completo (/api/*)
└── tests/Feature/                # AgricolaTest.php y BrunoCollectionTest.php
```

---

## Requisitos e instalación

- **PHP 8.3** o superior con extensiones `pdo_sqlite`, `sqlite3`, `mbstring`, `openssl`, `xml`, `dom`, `curl`, `fileinfo`.
- **Composer 2**.
- **Bruno** o `curl` para consumir y probar la API.

### Pasos de instalación

```bash
composer install
cp .env.example .env
php artisan key:generate
php -r "file_exists('database/laravel.sqlite') || touch('database/laravel.sqlite');"
php artisan migrate --seed
php artisan serve --host=127.0.0.1 --port=3000
```

En **Windows PowerShell**, sustituir `cp .env.example .env` por:

```powershell
Copy-Item .env.example .env
```

Verificar que la API responde abriendo `http://localhost:3000/api/health` (debe devolver `"ok": true` y `"framework": "Laravel"`). También puede iniciarse con `composer run dev`.

---

## Configuración (`.env`)

| Variable | Valor inicial | Uso |
|---|---|---|
| `APP_KEY` | Generada con Artisan | Clave de cifrado de la aplicación Laravel |
| `APP_URL` | `http://localhost:3000` | URL base del servicio |
| `DB_CONNECTION` | `sqlite` | Motor de base de datos |
| `DB_DATABASE` | `database/laravel.sqlite` | Ruta del archivo SQLite |
| `SANCTUM_TOKEN_EXPIRATION` | `480` | Vigencia del token personal de Sanctum en minutos |
| `RATE_LIMIT_WINDOW_SECONDS` | `60` | Ventana de limitación de solicitudes en segundos |
| `RATE_LIMIT_MAX_REQUESTS` | `100` | Máximo de solicitudes por usuario en la ventana |
| `AUTH_RATE_LIMIT_MAX_REQUESTS` | `20` | Máximo de intentos de login por IP en la ventana |

> Si modificas `.env`, ejecuta `php artisan config:clear` y reinicia el servidor. Para reiniciar la base de demostración a su estado original, ejecuta `php artisan migrate:fresh --seed`.

---

## Seguridad, roles y autenticación (Laravel Sanctum)

Todas las rutas de negocio están protegidas con `auth:sanctum`, `EnsureActiveUser`, `Role` y `ApiLimit`:

| Rol | Correo | Contraseña | Permisos |
|---|---|---|---|
| `ADMIN` | `admin@pinaagro.cr` | `Admin123!` | Acceso total: fincas, lotes, secciones, áreas, catálogo de etapas, unidades, usuarios y eliminaciones lógicas |
| `OPERADOR` | `operador@pinaagro.cr` | `Operador123!` | Consultar todo y crear/actualizar lotes, secciones, distribución de áreas, unidades y cambios de etapa |
| `CONSULTA` | `consulta@pinaagro.cr` | `Consulta123!` | Solo lectura de recursos, historiales y reportes |

El endpoint `POST /api/auth/login` devuelve `data.token` (token personal de Sanctum), que debe enviarse en cada solicitud mediante el encabezado `Authorization: Bearer <token>`. El endpoint `POST /api/auth/logout` revoca el token activo.

---

## Cobertura funcional y endpoints principales

Se cubren íntegramente los requisitos **RF-01 a RF-06**, seguridad y los **14 endpoints esperados** del enunciado (más sus operaciones CRUD y consultas complementarias en [DOCUMENTACION_ENDPOINTS.md](docs/DOCUMENTACION_ENDPOINTS.md)):

| Requisito | Endpoints clave |
|---|---|
| **Salud y Auth** | `GET /api/health`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/register`, `GET /api/auth/usuarios` |
| **RF-01 Fincas** | `POST /api/fincas`, `GET /api/fincas`, `GET /api/fincas/{id}`, `PUT/PATCH /api/fincas/{id}`, `DELETE /api/fincas/{id}`, `GET /api/fincas/{id}/lotes`, `GET /api/fincas/{id}/resumen` |
| **RF-02 Lotes** | `POST /api/fincas/{id}/lotes`, `POST /api/lotes`, `GET /api/lotes`, `GET /api/lotes/{id}`, `PUT/PATCH /api/lotes/{id}`, `DELETE /api/lotes/{id}`, `GET /api/lotes/{id}/secciones`, `GET /api/lotes/{id}/resumen` |
| **RF-03 y RF-04 Secciones y Áreas** | `POST /api/secciones`, `GET /api/secciones` (filtros `condicion`, `loteId`, `fincaId`), `PATCH /api/secciones/{id}/areas`, `GET /api/secciones/{id}/areas/{total\|sin-preparar\|preparada\|sembrada\|disponible}` |
| **RF-05 Etapas y Unidades** | `POST/GET/PUT/PATCH/DELETE /api/etapas-productivas`, `GET /api/etapas-productivas/{id}/secciones`, `POST/GET /api/unidades-productivas`, `PATCH /api/unidades-productivas/{id}/etapa`, `GET /api/unidades-productivas/{id}/historial` |
| **RF-06 Reportes** | `GET /api/reportes/resumen-general`, `GET /api/reportes/areas-por-finca`, `GET /api/reportes/areas-por-lote`, `GET /api/reportes/areas-por-seccion`, `GET /api/reportes/produccion-por-etapa` |

---

## Pruebas con Bruno y PHPUnit

### Colección Bruno (`bruno/`)

1. Inicia el servidor: `php artisan serve --port=3000`.
2. Abre Bruno, selecciona **Open Collection** y elige la carpeta `bruno/`.
3. Selecciona el entorno **Local** (`http://localhost:3000`).
4. Ejecuta las carpetas en orden (`01-Auth` a `07-Seguridad`). `02-Login-Admin` guarda automáticamente el token Sanctum en `token`.

### Pruebas automatizadas (`PHPUnit`)

```bash
php artisan test
```

- [AgricolaTest.php](tests/Feature/AgricolaTest.php): verifica autenticación Sanctum, expiración, revocación, roles RBAC, CRUD jerárquico, reglas de áreas, transacciones atómicas con rollback real, reportes consolidados y rate limiting (`429`).
- [BrunoCollectionTest.php](tests/Feature/BrunoCollectionTest.php): ejecuta secuencialmente todas las solicitudes `.bru` de la colección contra el kernel HTTP de Laravel y valida cada código de respuesta esperado.

---

## Entregables del proyecto

| Entregable | Ubicación |
|---|---|
| Código fuente completo de la API | `app/`, `routes/`, `bootstrap/`, `config/`, `public/`, `composer.json` |
| Creación y carga de base de datos SQLite | [Migraciones](database/migrations/), [DatabaseSeeder.php](database/seeders/DatabaseSeeder.php), [schema.sql](database/schema.sql), [seed.sql](database/seed.sql) |
| Diagrama entidad-relación | [diagrama_er.md](docs/diagrama_er.md) y [diagrama_er.svg](docs/diagrama_er.svg) |
| Documentación de endpoints | [DOCUMENTACION_ENDPOINTS.md](docs/DOCUMENTACION_ENDPOINTS.md) |
| Colección HTTP (Bruno) | [bruno/](bruno/) |
| Documento técnico y guía de defensa | [DOCUMENTO_TECNICO.md](docs/DOCUMENTO_TECNICO.md) y [GUIA_ESTUDIO_DEFENSA_LARAVEL.docx](docs/GUIA_ESTUDIO_DEFENSA_LARAVEL.docx) |
