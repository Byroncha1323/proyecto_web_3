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
- **Fabricio Vega**: Documentar la regla de que las etapas solo aplican a secciones con área sembrada > 0, las subdivisiones en `unidades_productivas` y las transacciones de `historial_etapas` (`RF-05`).
- **Feno (Yeferson)**: Documentar las consultas de consolidación, métricas de producción (`RF-06`) y revisar el documento completo.
