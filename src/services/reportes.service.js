const { getDb } = require('../db/connection');
const { parsePositiveId, roundHa } = require('../utils/validators');

const AREA_FIELDS = ['area_total_ha', 'area_sin_preparar_ha', 'area_preparada_ha', 'area_sembrada_ha', 'area_disponible_ha'];
const ACTIVE_FROM = `FROM secciones s
  JOIN lotes l ON l.id = s.lote_id
  JOIN fincas f ON f.id = l.finca_id
  WHERE s.estado = 'ACTIVA' AND l.estado = 'ACTIVO' AND f.estado = 'ACTIVA'`;

function roundAreas(row) {
  return Object.fromEntries(Object.entries(row).map(([key, value]) =>
    [key, key.endsWith('_ha') ? roundHa(value) : value]));
}

/** Consolida totales globales de hectáreas por condición en jerarquías activas. */
function getResumenGeneralAreas() {
  const sums = AREA_FIELDS.map((field) => `COALESCE(SUM(s.${field}), 0) AS ${field}`).join(', ');
  return roundAreas(getDb().prepare(`SELECT COUNT(*) AS cantidad_secciones, ${sums} ${ACTIVE_FROM}`).get());
}

/** Consolida áreas por sección activa con filtros opcionales por fincaId y loteId. */
function getAreasPorSeccion(filters = {}) {
  const params = [];
  let where = '';
  for (const [filter, column] of [['fincaId', 'f.id'], ['loteId', 'l.id']]) {
    if (filters[filter] !== undefined) {
      where += ` AND ${column} = ?`;
      params.push(parsePositiveId(filters[filter], filter));
    }
  }
  return getDb().prepare(`SELECT s.id AS seccion_id, s.codigo, s.nombre,
    l.id AS lote_id, f.id AS finca_id,
    ${AREA_FIELDS.map((field) => `s.${field}`).join(', ')}
    ${ACTIVE_FROM}${where} ORDER BY f.id, l.id, s.id`).all(...params).map(roundAreas);
}

/** Consolida áreas por lote activo conservando lotes vacíos en 0 ha. */
function getAreasPorLote(filters = {}) {
  const params = [];
  let filter = '';
  if (filters.fincaId !== undefined) {
    filter = ' AND f.id = ?';
    params.push(parsePositiveId(filters.fincaId, 'fincaId'));
  }
  return getDb().prepare(`SELECT l.id AS lote_id, l.codigo, l.nombre, f.id AS finca_id,
    l.area_total_ha, COUNT(s.id) AS cantidad_secciones,
    COALESCE(SUM(s.area_total_ha), 0) AS area_en_secciones_ha,
    ${AREA_FIELDS.slice(1).map((field) => `COALESCE(SUM(s.${field}), 0) AS ${field}`).join(', ')}
    FROM lotes l JOIN fincas f ON f.id = l.finca_id
    LEFT JOIN secciones s ON s.lote_id = l.id AND s.estado = 'ACTIVA'
    WHERE l.estado = 'ACTIVO' AND f.estado = 'ACTIVA'${filter}
    GROUP BY l.id ORDER BY f.id, l.id`).all(...params).map(roundAreas);
}

/** Consolida áreas por finca activa junto con el resumen total general. */
function getAreasPorFinca() {
  const fincas = getDb().prepare(`SELECT f.id AS finca_id, f.codigo, f.nombre, f.area_total_ha,
    COUNT(DISTINCT l.id) AS cantidad_lotes, COUNT(s.id) AS cantidad_secciones,
    COALESCE(SUM(s.area_total_ha), 0) AS area_en_secciones_ha,
    ${AREA_FIELDS.slice(1).map((field) => `COALESCE(SUM(s.${field}), 0) AS ${field}`).join(', ')}
    FROM fincas f
    LEFT JOIN lotes l ON l.finca_id = f.id AND l.estado = 'ACTIVO'
    LEFT JOIN secciones s ON s.lote_id = l.id AND s.estado = 'ACTIVA'
    WHERE f.estado = 'ACTIVA' GROUP BY f.id ORDER BY f.id`).all().map(roundAreas);
  return { fincas, totales: getResumenGeneralAreas() };
}

/** Consolida secciones distintas y hectáreas sembradas activas por etapa productiva. */
function getProduccionPorEtapa() {
  // Sumar unidades evita repetir el área completa de una sección por cada subdivisión.
  return getDb().prepare(`SELECT ep.id AS etapa_id, ep.nombre AS etapa,
    COUNT(DISTINCT s.id) AS cantidad_secciones,
    COUNT(up.id) AS cantidad_unidades_productivas,
    COALESCE(SUM(up.area_sembrada_ha), 0) AS area_sembrada_ha
    FROM unidades_productivas up
    JOIN secciones s ON s.id = up.seccion_id
    JOIN lotes l ON l.id = s.lote_id
    JOIN fincas f ON f.id = l.finca_id
    JOIN etapas_productivas ep ON ep.id = up.etapa_actual_id
    WHERE up.estado = 'ACTIVA' AND s.estado = 'ACTIVA'
      AND s.area_sembrada_ha > 0 AND l.estado = 'ACTIVO' AND f.estado = 'ACTIVA'
    GROUP BY ep.id ORDER BY ep.orden, ep.id`).all().map(roundAreas);
}

module.exports = { getResumenGeneralAreas, getAreasPorFinca, getAreasPorLote, getAreasPorSeccion, getProduccionPorEtapa };
