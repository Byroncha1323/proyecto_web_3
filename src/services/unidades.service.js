const { ApiError } = require('../utils/ApiError');

/**
 * MÓDULO ASIGNADO A: Fabricio Vega (RF-05: Unidades Productivas e Historial de Etapas)
 *
 * TODO (Fabricio Vega): Implementar usando getDb() y runInTransaction() de '../db/connection':
 * 1. listUnidades(filters): listar unidades productivas (filtrar por ?seccionId=, ?etapaId=, ?estado=).
 *    IMPORTANTE: solo secciones con area_sembrada_ha > 0 pueden estar en producción.
 * 2. getUnidadOrThrow(id): consultar unidad productiva con detalle de etapa, sección, lote y finca.
 * 3. createUnidadProductiva(payload, userId):
 *    - Validar que la sección exista, esté ACTIVA y tenga area_sembrada_ha > 0 (si no, 400).
 *    - Validar que suma de unidades activas de la sección + nueva <= seccion.area_sembrada_ha.
 *    - Validar etapa activa.
 *    - En transacción: insertar en unidades_productivas y crear primer registro en historial_etapas
 *      con estado_registro = 'ACTIVA' y fecha_fin = NULL.
 * 4. cambiarEtapaUnidad(unidadId, payload, userId):
 *    - En transacción: cerrar registro previo en historial_etapas (estado_registro = 'FINALIZADA',
 *      fecha_fin = fechaCambio), insertar nuevo registro ACTIVA y actualizar etapa_actual_id.
 * 5. getHistorialUnidad(unidadId): devolver evolución cronológica de etapas de la unidad.
 */

function notImplemented(feature) {
  throw new ApiError(501, `Pendiente de implementar por Fabricio Vega: ${feature}`, 'NOT_IMPLEMENTED');
}

module.exports = {
  listUnidades: () => notImplemented('listUnidades'),
  getUnidadOrThrow: () => notImplemented('getUnidadOrThrow'),
  createUnidadProductiva: () => notImplemented('createUnidadProductiva'),
  cambiarEtapaUnidad: () => notImplemented('cambiarEtapaUnidad'),
  getHistorialUnidad: () => notImplemented('getHistorialUnidad')
};
