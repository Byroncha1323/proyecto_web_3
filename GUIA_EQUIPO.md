# Guía de Trabajo del Equipo (5 Integrantes) — Rama `main`

Repositorio: `https://github.com/Byroncha1323/proyecto_web_3.git`
Regla de trabajo: **Todos trabajan sobre la rama `main`**. Antes de iniciar y antes de hacer `git push`, SIEMPRE ejecutar `git pull origin main`.

---

## 1. Estado Inicial (Montado por Byron)

Byron ya dejó montado y probado en `main`:
- Proyecto Node.js + Express + SQLite (`package.json`, `src/app.js`, `src/server.js`).
- Base de datos relacional completa (`database/schema.sql` + `database/seed.sql` + `src/db/*`) con las 7 tablas y datos iniciales.
- Seguridad completa:
  - Autenticación JWT (`src/routes/auth.routes.js`, `src/middlewares/auth.js`).
  - Autorización por roles `ADMIN`, `OPERADOR`, `CONSULTA` (`src/middlewares/authorize.js`).
  - Rate Limiting por usuario o IP (`src/middlewares/rateLimiter.js`).
  - Manejo centralizado de errores (`src/middlewares/errorHandler.js`) y validadores (`src/utils/validators.js`).
- Módulo completo de **Fincas (`RF-01`)**: `src/services/fincas.service.js` y `src/routes/fincas.routes.js`.
- Esqueletos con `TODO` para cada compañero (archivos separados por módulo para **evitar conflictos** en `main`).
- Base de Bruno (`bruno/01-Auth`, `bruno/02-Fincas`, `bruno/07-Seguridad`) y pruebas base (`tests/api.test.js`).

---

## 2. Orden de Trabajo y Qué le Toca Hacer a Cada Compañero

> **Importante para la Defensa (50 pts):** Cada integrante debe entender y defender el módulo que programó, sus validaciones, sus pruebas y su colección en Bruno.

### 1) Byron (Ya completado y subido)
- Arquitectura base, Base de Datos, Autenticación JWT, Autorización RBAC, Rate Limiting y **Módulo Fincas (`RF-01`)**.

### 2) Sebas Benavides — Módulo de Lotes (`RF-02`)
- **Archivos a editar:**
  - `src/services/lotes.service.js`
  - `src/routes/lotes.routes.js`
- **Archivos nuevos que debe crear:**
  - `bruno/03-Lotes/*.bru` (peticiones para `POST /api/fincas/1/lotes`, `GET /api/lotes`, `GET /api/lotes/1`, `PATCH /api/lotes/1`, `DELETE /api/lotes/1`, `GET /api/lotes/1/secciones`, `GET /api/lotes/1/resumen`).
  - `tests/lotes.test.js` (pruebas automatizadas de su módulo).
  - Completar su sección en `docs/DOCUMENTACION_ENDPOINTS.md` y `docs/DOCUMENTO_TECNICO.md`.
- **Qué tiene que programar:**
  1. CRUD completo + eliminación lógica de Lotes (`estado = 'INACTIVO'`).
  2. Validar que la finca exista y esté `ACTIVA`.
  3. Validar que el código del lote no se repita en la misma finca (`409`).
  4. Validar que la suma de `area_total_ha` de los lotes activos no supere `finca.area_total_ha` (`400`).
  5. Consultar secciones asociadas al lote (`GET /api/lotes/:id/secciones`) y resumen de áreas del lote (`GET /api/lotes/:id/resumen`).

### 3) Dar Cambronero — Módulo de Secciones y Gestión de Áreas (`RF-03` y `RF-04`)
- **Archivos a editar:**
  - `src/services/secciones.service.js`
  - `src/routes/secciones.routes.js`
- **Archivos nuevos que debe crear:**
  - `bruno/04-Secciones-y-Areas/*.bru` (peticiones para `POST /api/secciones`, `GET /api/secciones?condicion=sembrada`, `PATCH /api/secciones/1/areas`, `GET /api/secciones/1/areas`, consultas individuales por tipo de área, `etapa-actual` y `historial-etapas`).
  - `tests/secciones.test.js`.
  - Completar su sección en `docs/DOCUMENTACION_ENDPOINTS.md` y `docs/DOCUMENTO_TECNICO.md`.
- **Qué tiene que programar:**
  1. CRUD completo + eliminación lógica de Secciones.
  2. Validar que el lote esté `ACTIVO` y que la suma de secciones activas no supere `lote.area_total_ha`.
  3. Implementar `PATCH /api/secciones/:id/areas` y `GET /api/secciones/:id/areas` con las 4 áreas mutuamente excluyentes (`area_sin_preparar_ha`, `area_preparada_ha`, `area_sembrada_ha`, `area_disponible_ha`), garantizando que su suma nunca supere `area_total_ha` y sin permitir bajar `area_sembrada_ha` por debajo de las unidades productivas activas.
  4. Implementar filtros por condición (`?condicion=sin_preparar|preparada|sembrada|disponible`) y endpoints individuales de áreas (`RF-04`: `/areas/total`, `/areas/sin-preparar`, `/areas/preparada`, `/areas/sembrada`, `/areas/disponible`).

### 4) Fabricio Vega — Etapas Productivas, Unidades Productivas e Historial (`RF-05`)
- **Archivos a editar:**
  - `src/services/etapas.service.js` y `src/routes/etapas.routes.js`
  - `src/services/unidades.service.js` y `src/routes/unidades.routes.js`
- **Archivos nuevos que debe crear:**
  - `bruno/05-Etapas-y-Unidades-Productivas/*.bru` (peticiones para `GET/POST/PATCH /api/etapas-productivas`, `GET /api/etapas-productivas/:id/secciones`, `POST /api/unidades-productivas`, `PATCH /api/unidades-productivas/1/etapa`, `GET /api/unidades-productivas/1/historial`).
  - `tests/etapas-unidades.test.js`.
  - Completar su sección en `docs/DOCUMENTACION_ENDPOINTS.md` y `docs/DOCUMENTO_TECNICO.md`.
- **Qué tiene que programar:**
  1. CRUD del catálogo `/api/etapas-productivas` y consulta `GET /api/etapas-productivas/:id/secciones`.
  2. Registro de unidades productivas (`POST /api/unidades-productivas`) validando **obligatoriamente** que la sección tenga `area_sembrada_ha > 0` y que la suma de unidades activas no supere el área sembrada de la sección.
  3. Cambio de etapa (`PATCH /api/unidades-productivas/:id/etapa`) dentro de una transacción (`runInTransaction`) que cierre la etapa anterior en `historial_etapas` (`fecha_fin`, `estado_registro = 'FINALIZADA'`) y abra la nueva (`estado_registro = 'ACTIVA'`, `registrado_por`).
  4. Consulta de etapa actual e historial (`GET /api/unidades-productivas/:id/historial`).

### 5) Feno (Yeferson) — ÚLTIMO: Reportes Consolidados (`RF-06`), Revisión Integral, Diagrama ER y Cierre
- **Archivos a editar:**
  - `src/services/reportes.service.js` y `src/routes/reportes.routes.js`
  - `docs/diagrama_er.md`
  - `docs/DOCUMENTACION_ENDPOINTS.md`
  - `docs/DOCUMENTO_TECNICO.md`
  - `package.json` (actualizar script `"test": "node --test tests/*.test.js"` cuando todos hayan subido sus pruebas)
- **Archivos nuevos que debe crear:**
  - `bruno/06-Reportes/*.bru` (peticiones para `/api/reportes/areas-por-finca`, `/api/reportes/areas-por-lote`, `/api/reportes/areas-por-seccion`, `/api/reportes/resumen-general`, `/api/reportes/produccion-por-etapa`).
  - `tests/reportes.test.js`.
- **Qué tiene que hacer:**
  1. Implementar los 5 endpoints de reportes consolidados (`RF-06`), garantizando totales exactos en hectáreas y que en `/produccion-por-etapa` solo aparezcan secciones activas con `area_sembrada_ha > 0`.
  2. Completar el Diagrama Entidad-Relación en `docs/diagrama_er.md` a partir de `database/schema.sql`.
  3. **Revisión final de calidad:**
     - Verificar que no quede ningún endpoint devolviendo `501 NOT_IMPLEMENTED`.
     - Ejecutar `npm run db:reset` y correr todas las pruebas (`node --test tests/*.test.js`).
     - Ejecutar toda la colección completa en **Bruno** (`bruno/01` hasta `bruno/07`) comprobando que todos los endpoints, códigos HTTP y validaciones respondan bien.
     - Revisar que `docs/DOCUMENTACION_ENDPOINTS.md` y `docs/DOCUMENTO_TECNICO.md` estén completos y sin `TODO` pendientes.

---

## 3. Comandos Git para Cada Compañero (Trabajando en `main`)

### Primera vez en su computadora:
```bash
git clone https://github.com/Byroncha1323/proyecto_web_3.git
cd proyecto_web_3
npm install
Copy-Item .env.example .env
npm test
```

### Cada vez que vayan a programar y subir cambios:
```bash
git checkout main
git pull origin main
# (Hacer su código, pruebas y archivos en bruno/)
npm test
git status
git add .
git commit -m "feat(su-modulo): descripcion clara de lo que implemento"
git push origin main
```
