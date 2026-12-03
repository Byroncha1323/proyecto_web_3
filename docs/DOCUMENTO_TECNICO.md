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
- **Sebas Benavides**: Documentar validación de capacidad de lotes respecto al área de la finca (`RF-02`).
- **Dar Cambronero**: Documentar la distribución mutuamente excluyente de áreas (`sin_preparar`, `preparada`, `sembrada`, `disponible`) y cómo se evita la doble contabilidad (`RF-03` / `RF-04`).
- **Fabricio Vega (`RF-05` — Reglas de Negocio de Etapas, Unidades Productivas e Historial Transaccional)**:
  - **Restricción estricta de área sembrada (`area_sembrada_ha > 0`)**: Las etapas productivas únicamente aplican sobre áreas efectivamente sembradas. Tanto al registrar unidades productivas (`POST /api/unidades-productivas`) como al listar unidades o consultar `GET /api/etapas-productivas/:id/secciones`, el sistema exige que la sección esté `ACTIVA` y posea `area_sembrada_ha > 0`, rechazando con `400 SECCION_SIN_AREA_SEMBRADA` cualquier intento sobre terrenos disponibles, sin preparar o únicamente preparados.
  - **Subdivisiones independientes (`unidades_productivas`)**: Una misma sección puede dividirse en múltiples unidades productivas con fechas de siembra y etapas distintas (por ejemplo, `UP-SEC1-A` y `UP-SEC1-B`). Antes de insertar, el servicio calcula la suma de `area_sembrada_ha` de las unidades `ACTIVA` de la sección y verifica que `suma_actual + nueva_area <= seccion.area_sembrada_ha` (redondeado a 4 decimales), evitando sobreasignación (`400 AREA_EXCEDIDA`).
  - **Trazabilidad atómica con `runInTransaction`**:
    - Al crear una unidad productiva, dentro de una única transacción SQLite (`BEGIN IMMEDIATE ... COMMIT`) se inserta la fila en `unidades_productivas` y su primer registro en `historial_etapas` con `estado_registro = 'ACTIVA'`, `fecha_fin = NULL` y el `registrado_por` del token JWT.
    - Al ejecutar `PATCH /api/unidades-productivas/:id/etapa`, se valida coherencia cronológica (`fecha_cambio >= fecha_inicio` de la etapa vigente) y, dentro de una transacción atómica, se marca la etapa anterior como `FINALIZADA` asignando `fecha_fin = fecha_cambio`, se inserta el nuevo registro `ACTIVA` y se actualiza `etapa_actual_id`. Si cualquier paso falla, se ejecuta `ROLLBACK` automático para evitar estados inconsistentes entre la unidad y su historial.
- **Feno (Yeferson)**: Documentar las consultas de consolidación, métricas de producción (`RF-06`) y revisar el documento completo.
