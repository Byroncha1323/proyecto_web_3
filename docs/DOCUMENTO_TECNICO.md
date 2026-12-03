# Documento Técnico — API REST Control Agrícola de Piña

## 1. Arquitectura Base (Implementada por Byron)

- **Tecnología**: Node.js + Express + SQLite (`node:sqlite` con `PRAGMA foreign_keys = ON`). No se utiliza JSON Server; se implementa una API REST real con capa de rutas, servicios, middlewares y persistencia relacional.
- **Autenticación vs Autorización**:
  - `authenticate` (`401 Unauthorized`): valida firma y vigencia de token JWT Bearer.
  - `authorize(...roles)` (`403 Forbidden`): valida permisos por rol (`ADMIN`, `OPERADOR`, `CONSULTA`).
- **API Rate Limiting (`429 Too Many Requests`)**:
  - `apiLimiter`: limita consumo por usuario autenticado (`user:<id>`) o IP cliente (`ip:<ip>`).
  - `authLimiter`: protege `/api/auth/login` contra fuerza bruta.
- **Esquema de Base de Datos**: Definido en `database/schema.sql` con restricciones `CHECK` para evitar áreas negativas o suma de áreas superior al total de la sección.

---

## 2. Decisiones y Reglas de Negocio por Completar por el Equipo

> **TODO (Equipo / Consolidación y revisión final por Feno / Yeferson):**
- **Sebas Benavides (`RF-02` — Validación de Capacidad de Lotes vs. Finca y Secciones)**:
  - **Existencia y estado activo de la finca (`FINCA_INACTIVE`)**: Todo lote nuevo o reactivado debe vincularse a una finca existente con `estado = 'ACTIVA'`. Si la finca no existe se responde `404 FINCA_NOT_FOUND`; si se encuentra `INACTIVA` se rechaza con `400 FINCA_INACTIVE`.
  - **Unicidad de código por finca (`DUPLICATE_CODE`)**: El par `(finca_id, codigo)` se normaliza a mayúsculas y debe ser único dentro de la misma finca. Cualquier duplicado en creación o edición retorna `409 DUPLICATE_CODE`.
  - **Control de capacidad máxima de la finca (`AREA_CAPACITY_EXCEEDED`)**: Antes de insertar o actualizar un lote con `estado = 'ACTIVO'`, el servicio `lotes.service.js` suma `area_total_ha` de todos los lotes activos de esa finca (excluyendo el lote actual en caso de edición) y valida que `area_usada + nueva_area <= finca.area_total_ha` (redondeado a 4 decimales mediante `roundHa`), rechazando excesos con `400 AREA_CAPACITY_EXCEEDED`.
  - **Integridad descendente con secciones activas (`AREA_CONFLICT`)**: Al modificar `area_total_ha` mediante `PUT/PATCH /api/lotes/:id`, el nuevo valor no puede ser inferior a la suma de `area_total_ha` de las secciones con `estado = 'ACTIVA'` pertenecientes a ese lote (`400 AREA_CONFLICT`), además de exponer el balance consolidado en `GET /api/lotes/:id/resumen`.
- **Dar Cambronero**: Documentar la distribución mutuamente excluyente de áreas (`sin_preparar`, `preparada`, `sembrada`, `disponible`) y cómo se evita la doble contabilidad (`RF-03` / `RF-04`).
- **Fabricio Vega (`RF-05` — Reglas de Negocio de Etapas, Unidades Productivas e Historial Transaccional)**:
  - **Restricción estricta de área sembrada (`area_sembrada_ha > 0`)**: Las etapas productivas únicamente aplican sobre áreas efectivamente sembradas. Tanto al registrar unidades productivas (`POST /api/unidades-productivas`) como al listar unidades o consultar `GET /api/etapas-productivas/:id/secciones`, el sistema exige que la sección esté `ACTIVA` y posea `area_sembrada_ha > 0`, rechazando con `400 SECCION_SIN_AREA_SEMBRADA` cualquier intento sobre terrenos disponibles, sin preparar o únicamente preparados.
  - **Subdivisiones independientes (`unidades_productivas`)**: Una misma sección puede dividirse en múltiples unidades productivas con fechas de siembra y etapas distintas (por ejemplo, `UP-SEC1-A` y `UP-SEC1-B`). Antes de insertar, el servicio calcula la suma de `area_sembrada_ha` de las unidades `ACTIVA` de la sección y verifica que `suma_actual + nueva_area <= seccion.area_sembrada_ha` (redondeado a 4 decimales), evitando sobreasignación (`400 AREA_EXCEDIDA`).
  - **Trazabilidad atómica con `runInTransaction`**:
    - Al crear una unidad productiva, dentro de una única transacción SQLite (`BEGIN IMMEDIATE ... COMMIT`) se inserta la fila en `unidades_productivas` y su primer registro en `historial_etapas` con `estado_registro = 'ACTIVA'`, `fecha_fin = NULL` y el `registrado_por` del token JWT.
    - Al ejecutar `PATCH /api/unidades-productivas/:id/etapa`, se valida coherencia cronológica (`fecha_cambio >= fecha_inicio` de la etapa vigente) y, dentro de una transacción atómica, se marca la etapa anterior como `FINALIZADA` asignando `fecha_fin = fecha_cambio`, se inserta el nuevo registro `ACTIVA` y se actualiza `etapa_actual_id`. Si cualquier paso falla, se ejecuta `ROLLBACK` automático para evitar estados inconsistentes entre la unidad y su historial.
- **Feno (Yeferson)**: Documentar las consultas de consolidación, métricas de producción (`RF-06`) y revisar el documento completo.
---

## Reglas de Negocio: Secciones y Áreas Mutuamente Excluyentes (RF-03 y RF-04)

- **No doble contabilidad (áreas mutuamente excluyentes):** Cada superficie física de una sección pertenece a una sola categoría (`area_sin_preparar_ha`, `area_preparada_ha`, `area_sembrada_ha` o `area_disponible_ha`). Todas deben ser `>= 0` y su suma redondeada a 4 decimales nunca puede superar `area_total_ha` de la sección.
- **Capacidad del lote y lote activo:** Solo se admiten secciones activas en lotes existentes con `estado = 'ACTIVO'`, y la suma de `area_total_ha` de las secciones activas del lote no puede exceder `lote.area_total_ha`.
- **Protección de unidades productivas activas y producción real:** `area_sembrada_ha` no puede reducirse por debajo de la suma de `area_sembrada_ha` de las `unidades_productivas` activas de la sección, y una sección sin área sembrada no se considera en producción.
- **Estado de utilización automático:** Se calcula como `'INACTIVA'` si la sección está inactiva, el estado único si solo hay un área `> 0`, o `'MIXTA'` si coexisten dos o más áreas con valor positivo.
