# Documentación de Endpoints — API REST Control Agrícola de Piña

- **URL base local**: `http://localhost:3000`
- **Formato**: `application/json`
- **Autenticación**: `Authorization: Bearer <token>`

---

## 1. Endpoints Base (Implementados por Byron)

### Salud y Autenticación
- `GET /api/health` (Público) — Estado del servidor.
- `POST /api/auth/login` (Público) — Login con email y contraseña; devuelve JWT.
- `POST /api/auth/register` (`ADMIN`) — Registrar usuario con rol (`ADMIN`, `OPERADOR`, `CONSULTA`).
- `GET /api/auth/me` (Autenticado) — Perfil del usuario actual.
- `GET /api/auth/usuarios` (`ADMIN`) — Listado de usuarios.

### Fincas (`RF-01`)
- `POST /api/fincas` (`ADMIN`) — Registrar finca.
- `GET /api/fincas` (`ADMIN`, `OPERADOR`, `CONSULTA`) — Consultar fincas (`?estado=ACTIVA|INACTIVA`, `?incluirInactivas=true`).
- `GET /api/fincas/:id` (`ADMIN`, `OPERADOR`, `CONSULTA`) — Consultar finca por ID.
- `PUT` / `PATCH /api/fincas/:id` (`ADMIN`) — Actualizar finca.
- `DELETE /api/fincas/:id` (`ADMIN`) — Eliminar lógicamente finca (`estado = INACTIVA`).
- `GET /api/fincas/:id/lotes` (`ADMIN`, `OPERADOR`, `CONSULTA`) — Consultar lotes de una finca.
- `GET /api/fincas/:id/resumen` (`ADMIN`, `OPERADOR`, `CONSULTA`) — Resumen productivo y de áreas de la finca.

---

## 2. Secciones por Documentar por Cada Compañero

> **TODO:** Conforme cada integrante termine su módulo, debe documentar aquí ejemplos de `Request` y `Response` (con códigos `200`, `201`, `400`, `401`, `403`, `404`, `429`):

- **Sebas Benavides (`RF-02` — Administración de Lotes)**:

### Módulo de Lotes (`/api/lotes`, `/api/fincas/:id/lotes`)

Todos los endpoints requieren cabecera `Authorization: Bearer <token>`.

#### Consultas de Lotes
| Método | Endpoint | Roles permitidos | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/lotes` | `ADMIN`, `OPERADOR`, `CONSULTA` | Lista lotes activos. Soporta filtros opcionales `?fincaId=<id>` y `?estado=ACTIVO\|INACTIVO`. |
| `GET` | `/api/lotes/:id` | `ADMIN`, `OPERADOR`, `CONSULTA` | Obtiene el detalle de un lote por su ID (`404` si no existe). |
| `GET` | `/api/lotes/:id/secciones` | `ADMIN`, `OPERADOR`, `CONSULTA` | Devuelve las secciones activas asociadas al lote (`?incluirInactivas=true` opcional). |
| `GET` | `/api/lotes/:id/resumen` | `ADMIN`, `OPERADOR`, `CONSULTA` | Retorna el resumen estructural del lote y la distribución de hectáreas (`sin_preparar`, `preparada`, `sembrada`, `disponible`). |

#### Gestión y Mantenimiento de Lotes
| Método | Endpoint | Roles permitidos | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/lotes` | `ADMIN`, `OPERADOR` | Registra un nuevo lote enviando `finca_id`, `codigo`, `nombre` y `area_total_ha` en el body. |
| `POST` | `/api/fincas/:id/lotes` | `ADMIN`, `OPERADOR` | Registra un nuevo lote asociado directamente a la finca `:id`. |
| `PUT` / `PATCH` | `/api/lotes/:id` | `ADMIN`, `OPERADOR` | Actualiza los datos o el área de un lote validando límites de capacidad de finca y secciones. |
| `DELETE` | `/api/lotes/:id` | `ADMIN` | Realiza el borrado lógico del lote cambiando su estado a `INACTIVO`. |

**Ejemplo de payload (`POST /api/fincas/1/lotes`):**
```json
{
  "codigo": "LOT-003",
  "nombre": "Lote Este",
  "area_total_ha": 15.5
}
```

- **Dar Cambronero**: Documentar `RF-03` y `RF-04` (`/api/secciones`, `/api/secciones/:id/areas`).
- **Fabricio Vega (`RF-05` — Etapas Productivas, Unidades Productivas e Historial)**:

### Catálogo de Etapas Productivas (`/api/etapas-productivas`)
- `GET /api/etapas-productivas` (`ADMIN`, `OPERADOR`, `CONSULTA`) — Lista etapas ordenadas por `orden ASC` (`?estado=ACTIVA|INACTIVA`, `?incluirInactivas=true`).
- `POST /api/etapas-productivas` (`ADMIN`) — Registra una etapa productiva (`nombre` único, `orden > 0`, `duracion_estimada_dias` opcional).
- `GET /api/etapas-productivas/:id` (`ADMIN`, `OPERADOR`, `CONSULTA`) — Consulta el detalle de una etapa.
- `PUT` / `PATCH /api/etapas-productivas/:id` (`ADMIN`) — Actualiza datos de una etapa productiva.
- `DELETE /api/etapas-productivas/:id` (`ADMIN`) — Desactiva lógicamente la etapa (`estado = INACTIVA`, rechaza con `409` si tiene unidades productivas activas).
- `GET /api/etapas-productivas/:id/secciones` (`ADMIN`, `OPERADOR`, `CONSULTA`) — Devuelve las secciones y unidades activas en esa etapa (únicamente secciones con `area_sembrada_ha > 0`).

**Ejemplo `POST /api/etapas-productivas` (`201 Created`):**
```json
// Request
{
  "nombre": "Control Fitosanitario Especial",
  "descripcion": "Monitoreo preventivo previo a cosecha",
  "orden": 10,
  "duracion_estimada_dias": 12
}

// Response (201)
{
  "ok": true,
  "message": "Etapa productiva registrada.",
  "data": {
    "id": 10,
    "nombre": "Control Fitosanitario Especial",
    "descripcion": "Monitoreo preventivo previo a cosecha",
    "orden": 10,
    "duracion_estimada_dias": 12,
    "estado": "ACTIVA"
  }
}
```

### Unidades Productivas e Historial (`/api/unidades-productivas`)
- `GET /api/unidades-productivas` (`ADMIN`, `OPERADOR`, `CONSULTA`) — Lista unidades productivas en secciones con `area_sembrada_ha > 0` (`?seccionId=`, `?etapaId=`, `?estado=`).
- `POST /api/unidades-productivas` (`ADMIN`, `OPERADOR`) — Crea una subdivisión sembrada dentro de una sección válida y registra automáticamente su primer estado (`ACTIVA`) en `historial_etapas`.
- `GET /api/unidades-productivas/:id` (`ADMIN`, `OPERADOR`, `CONSULTA`) — Consulta la unidad productiva con su etapa actual, sección, lote y finca.
- `PATCH /api/unidades-productivas/:id/etapa` (`ADMIN`, `OPERADOR`) — Cambia de etapa en transacción: cierra el registro previo (`FINALIZADA` + `fecha_fin`), inserta el nuevo (`ACTIVA`) y actualiza `etapa_actual_id`.
- `GET /api/unidades-productivas/:id/etapa-actual` (`ADMIN`, `OPERADOR`, `CONSULTA`) — Consulta la etapa vigente de la unidad productiva.
- `GET /api/unidades-productivas/:id/historial` (`ADMIN`, `OPERADOR`, `CONSULTA`) — Devuelve la evolución cronológica completa de etapas de la unidad.

**Ejemplo `POST /api/unidades-productivas` (`201 Created` / `400 Bad Request`):**
```json
// Request
{
  "seccion_id": 4,
  "etapa_actual_id": 2,
  "codigo": "UP-SEC4-A",
  "area_sembrada_ha": 6.0,
  "fecha_siembra": "2026-11-05",
  "observaciones": "Subdivisión A de Upala"
}

// Response error si seccion.area_sembrada_ha == 0 o si excede el área sembrada (400)
{
  "ok": false,
  "error": {
    "code": "AREA_EXCEDIDA",
    "message": "El área solicitada supera el área sembrada disponible de la sección."
  }
}
```

**Ejemplo `PATCH /api/unidades-productivas/:id/etapa` (`200 OK`):**
```json
// Request
{
  "etapa_id": 4,
  "fecha_cambio": "2026-11-20",
  "observaciones": "Aplicación de inducción floral"
}

// Response (200)
{
  "ok": true,
  "message": "Etapa productiva actualizada.",
  "data": {
    "id": 1,
    "codigo": "UP-SEC1-A",
    "etapa_actual_id": 4,
    "etapa_actual": {
      "id": 4,
      "nombre": "Inducción floral",
      "fecha_inicio_etapa": "2026-11-20"
    }
  }
}
```

- **Feno (Yeferson)**: Documentar `RF-06` (`/api/reportes/*`) y consolidar/revisar la tabla final de endpoints.
---

## Módulo: Secciones y Distribución de Áreas (RF-03 y RF-04)

Todos los endpoints requieren autenticación Bearer JWT (`Authorization: Bearer <token>`).

- `GET /api/secciones` (`ADMIN`, `OPERADOR`, `CONSULTA`): Lista secciones filtrando por `loteId`, `fincaId`, `condicion` (`sin_preparar`, `preparada`, `sembrada`, `disponible`, `en_produccion`) y `estado`.
- `GET /api/secciones/:id` (`ADMIN`, `OPERADOR`, `CONSULTA`): Obtiene una sección por ID con datos de lote y finca (`404` si no existe).
- `POST /api/secciones` (`ADMIN`, `OPERADOR`): Crea una sección validando que el lote exista y esté `ACTIVO`, que la suma de secciones activas no supere `lote.area_total_ha` y que las áreas iniciales no superen `area_total_ha`.
- `PUT /api/secciones/:id` y `PATCH /api/secciones/:id` (`ADMIN`, `OPERADOR`): Actualiza datos y áreas validando capacidad del lote y unidades productivas activas.
- `DELETE /api/secciones/:id` (`ADMIN`): Eliminación lógica (`estado = 'INACTIVA'`, `estado_utilizacion = 'INACTIVA'`).
- `PATCH /api/secciones/:id/areas` (`ADMIN`, `OPERADOR`): Actualiza `area_sin_preparar_ha`, `area_preparada_ha`, `area_sembrada_ha` y `area_disponible_ha` garantizando `>= 0`, suma `<= area_total_ha`, sin doble contabilidad, `area_sembrada_ha >= suma(unidades_productivas activas)` y recalcula `estado_utilizacion`.
- `GET /api/secciones/:id/areas` y subrutas `/total`, `/sin-preparar`, `/preparada`, `/sembrada`, `/disponible` (`ADMIN`, `OPERADOR`, `CONSULTA`): Consultan la distribución completa o cada área individual en hectáreas.
- `GET /api/secciones/:id/etapa-actual` y `GET /api/secciones/:id/historial-etapas` (`ADMIN`, `OPERADOR`, `CONSULTA`): Consultan la etapa productiva vigente y el historial de etapas desde la sección.
