const { ApiError } = require('../utils/ApiError');

/**
 * MÓDULO ASIGNADO A: Sebas Benavides (RF-02: Administración de Lotes)
 *
 * TODO (Sebas Benavides): Implementar la lógica de negocio usando getDb() de '../db/connection':
 * 1. listLotes(filters): listar lotes activos (filtrar opcionalmente por ?fincaId= y ?estado=).
 * 2. getLoteOrThrow(id): consultar un lote por id (404 si no existe).
 * 3. createLote(payload):
 *    - Validar finca_id (debe existir y estar ACTIVA), codigo, nombre, area_total_ha (> 0).
 *    - Validar que codigo no esté duplicado dentro de la misma finca (409).
 *    - Validar que la suma de area_total_ha de lotes activos + nuevo lote <= finca.area_total_ha (400).
 * 4. updateLote(id, payload): actualizar datos validando área vs finca y vs secciones activas del lote.
 * 5. softDeleteLote(id): eliminación lógica (estado = 'INACTIVO').
 * 6. getLoteSecciones(loteId): devolver secciones activas asociadas al lote.
 * 7. getLoteResumen(loteId): resumen de áreas del lote (sin_preparar, preparada, sembrada, disponible).
 */

function notImplemented(feature) {
  throw new ApiError(501, `Pendiente de implementar por Sebas Benavides: ${feature}`, 'NOT_IMPLEMENTED');
}

module.exports = {
  listLotes: () => notImplemented('listLotes'),
  getLoteOrThrow: () => notImplemented('getLoteOrThrow'),
  createLote: () => notImplemented('createLote'),
  updateLote: () => notImplemented('updateLote'),
  softDeleteLote: () => notImplemented('softDeleteLote'),
  getLoteSecciones: () => notImplemented('getLoteSecciones'),
  getLoteResumen: () => notImplemented('getLoteResumen')
};
