const { ApiError } = require('../utils/ApiError');

/**
 * MÓDULO ASIGNADO A: Feno / Yeferson (RF-06: Reportes y Consultas Consolidadas + Revisión Final)
 *
 * TODO (Feno / Yeferson): Implementar consultas SQL consolidadas usando getDb():
 * 1. getResumenGeneralAreas(): totales globales de hectáreas (sin preparar, preparadas, sembradas, disponibles).
 * 2. getAreasPorFinca(): distribución de áreas por finca + totales generales.
 * 3. getAreasPorLote(filters): distribución de áreas por lote (opcional ?fincaId=).
 * 4. getAreasPorSeccion(filters): distribución de áreas por sección (opcional ?fincaId=, ?loteId=).
 * 5. getProduccionPorEtapa(): cantidad de secciones/unidades y hectáreas sembradas por etapa
 *    (asegurando que solo cuenten secciones activas con area_sembrada_ha > 0).
 */

function notImplemented(feature) {
  throw new ApiError(501, `Pendiente de implementar por Feno (Yeferson): ${feature}`, 'NOT_IMPLEMENTED');
}

module.exports = {
  getResumenGeneralAreas: () => notImplemented('getResumenGeneralAreas'),
  getAreasPorFinca: () => notImplemented('getAreasPorFinca'),
  getAreasPorLote: () => notImplemented('getAreasPorLote'),
  getAreasPorSeccion: () => notImplemented('getAreasPorSeccion'),
  getProduccionPorEtapa: () => notImplemented('getProduccionPorEtapa')
};
