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
- **Sebas Benavides**: Documentar `RF-02` (`/api/lotes`, `/api/fincas/:id/lotes`).
- **Dar Cambronero**: Documentar `RF-03` y `RF-04` (`/api/secciones`, `/api/secciones/:id/areas`).
- **Fabricio Vega**: Documentar `RF-05` (`/api/etapas-productivas`, `/api/unidades-productivas`).
- **Feno (Yeferson)**: Documentar `RF-06` (`/api/reportes/*`) y consolidar/revisar la tabla final de endpoints.
