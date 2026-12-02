const { ApiError } = require('../utils/ApiError');

/**
 * MÓDULO ASIGNADO A: Fabricio Vega (RF-05: Catálogo de Etapas Productivas)
 *
 * TODO (Fabricio Vega): Implementar usando getDb() de '../db/connection':
 * 1. listEtapas(): consultar etapas ordenadas por 'orden ASC'.
 * 2. getEtapaOrThrow(id): consultar una etapa por id (404 si no existe).
 * 3. createEtapa(payload): registrar etapa (nombre único, orden > 0, duracion_estimada_dias).
 * 4. updateEtapa(id, payload): actualizar etapa productiva.
 * 5. softDeleteEtapa(id): desactivar etapa lógicamente.
 * 6. getSeccionesByEtapa(etapaId): listar secciones/unidades en esa etapa (solo con area_sembrada_ha > 0).
 */

function notImplemented(feature) {
  throw new ApiError(501, `Pendiente de implementar por Fabricio Vega: ${feature}`, 'NOT_IMPLEMENTED');
}

module.exports = {
  listEtapas: () => notImplemented('listEtapas'),
  getEtapaOrThrow: () => notImplemented('getEtapaOrThrow'),
  createEtapa: () => notImplemented('createEtapa'),
  updateEtapa: () => notImplemented('updateEtapa'),
  softDeleteEtapa: () => notImplemented('softDeleteEtapa'),
  getSeccionesByEtapa: () => notImplemented('getSeccionesByEtapa')
};
