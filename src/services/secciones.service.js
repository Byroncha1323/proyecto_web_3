const { ApiError } = require('../utils/ApiError');

/**
 * MÓDULO ASIGNADO A: Dar Cambronero (RF-03 y RF-04: Secciones y Distribución de Áreas)
 *
 * TODO (Dar Cambronero): Implementar usando getDb() de '../db/connection':
 * 1. listSecciones(filters): filtrar por loteId, fincaId y condicion
 *    (sin_preparar, preparada, sembrada, disponible, en_produccion).
 * 2. getSeccionOrThrow(id): devolver sección con su lote y finca (404 si no existe).
 * 3. createSeccion(payload):
 *    - Validar que lote exista y esté ACTIVO.
 *    - Validar que suma de secciones activas del lote + nueva sección <= lote.area_total_ha.
 *    - Validar distribución inicial de áreas (suma <= area_total_ha).
 * 4. updateSeccion(id, payload): actualizar datos básicos validando capacidad del lote.
 * 5. softDeleteSeccion(id): eliminación lógica (estado = 'INACTIVA').
 * 6. updateSeccionAreas(id, payload):
 *    - Actualizar area_sin_preparar_ha, area_preparada_ha, area_sembrada_ha, area_disponible_ha.
 *    - Garantizar que todas sean >= 0 y su suma <= area_total_ha (sin doble conteo).
 *    - No reducir area_sembrada_ha por debajo de las unidades_productivas activas.
 *    - Actualizar estado_utilizacion automáticamente.
 * 7. getSeccionAreas(id): retornar distribución de áreas en hectáreas.
 * 8. getSeccionEtapaActual(id) y getSeccionHistorialEtapas(id).
 */

function notImplemented(feature) {
  throw new ApiError(501, `Pendiente de implementar por Dar Cambronero: ${feature}`, 'NOT_IMPLEMENTED');
}

module.exports = {
  listSecciones: () => notImplemented('listSecciones'),
  getSeccionOrThrow: () => notImplemented('getSeccionOrThrow'),
  createSeccion: () => notImplemented('createSeccion'),
  updateSeccion: () => notImplemented('updateSeccion'),
  softDeleteSeccion: () => notImplemented('softDeleteSeccion'),
  updateSeccionAreas: () => notImplemented('updateSeccionAreas'),
  getSeccionAreas: () => notImplemented('getSeccionAreas'),
  getSeccionEtapaActual: () => notImplemented('getSeccionEtapaActual'),
  getSeccionHistorialEtapas: () => notImplemented('getSeccionHistorialEtapas')
};
