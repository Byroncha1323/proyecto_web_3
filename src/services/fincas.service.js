const { getDb } = require('../db/connection');
const { ApiError } = require('../utils/ApiError');
const { requireNonEmptyString, requireValidArea, roundHa } = require('../utils/validators');

/** Obtiene una finca por su ID o lanza 404 si no existe. */
function getFincaOrThrow(id) {
  const db = getDb();
  const finca = db.prepare('SELECT * FROM fincas WHERE id = ?').get(id);
  if (!finca) {
    throw new ApiError(404, `No se encontró la finca con id ${id}.`, 'FINCA_NOT_FOUND');
  }
  return finca;
}

/** Lista fincas activas o filtradas por estado / incluirInactivas. */
function listFincas(filters = {}) {
  const db = getDb();
  const { estado, incluirInactivas } = filters;

  if (estado) {
    const normalized = String(estado).toUpperCase();
    if (!['ACTIVA', 'INACTIVA'].includes(normalized)) {
      throw new ApiError(400, "El filtro 'estado' debe ser 'ACTIVA' o 'INACTIVA'.", 'VALIDATION_ERROR');
    }
    return db.prepare('SELECT * FROM fincas WHERE estado = ? ORDER BY id ASC').all(normalized);
  }

  if (incluirInactivas === 'true' || incluirInactivas === true) {
    return db.prepare('SELECT * FROM fincas ORDER BY id ASC').all();
  }

  return db.prepare("SELECT * FROM fincas WHERE estado = 'ACTIVA' ORDER BY id ASC").all();
}

/** Registra una nueva finca validando código único y área positiva. */
function createFinca(payload) {
  const codigo = requireNonEmptyString(payload?.codigo, 'codigo').toUpperCase();
  const nombre = requireNonEmptyString(payload?.nombre, 'nombre');
  const ubicacion = requireNonEmptyString(payload?.ubicacion, 'ubicacion');
  const areaTotalHa = requireValidArea(payload?.area_total_ha, 'area_total_ha');
  const estado = payload?.estado ? String(payload.estado).toUpperCase() : 'ACTIVA';

  if (!['ACTIVA', 'INACTIVA'].includes(estado)) {
    throw new ApiError(400, "El campo 'estado' debe ser 'ACTIVA' o 'INACTIVA'.", 'VALIDATION_ERROR');
  }

  const db = getDb();
  const duplicate = db.prepare('SELECT id FROM fincas WHERE UPPER(codigo) = ?').get(codigo);
  if (duplicate) {
    throw new ApiError(409, `Ya existe una finca con el código '${codigo}'.`, 'DUPLICATE_CODE');
  }

  const result = db
    .prepare(
      'INSERT INTO fincas (codigo, nombre, ubicacion, area_total_ha, estado) VALUES (?, ?, ?, ?, ?)'
    )
    .run(codigo, nombre, ubicacion, areaTotalHa, estado);

  return getFincaOrThrow(result.lastInsertRowid);
}

/** Actualiza datos de finca asegurando que su área cubra los lotes activos. */
function updateFinca(id, payload) {
  const current = getFincaOrThrow(id);
  const db = getDb();

  const codigo =
    payload?.codigo !== undefined ? requireNonEmptyString(payload.codigo, 'codigo').toUpperCase() : current.codigo;
  const nombre = payload?.nombre !== undefined ? requireNonEmptyString(payload.nombre, 'nombre') : current.nombre;
  const ubicacion =
    payload?.ubicacion !== undefined ? requireNonEmptyString(payload.ubicacion, 'ubicacion') : current.ubicacion;
  const areaTotalHa =
    payload?.area_total_ha !== undefined
      ? requireValidArea(payload.area_total_ha, 'area_total_ha')
      : current.area_total_ha;
  const estado =
    payload?.estado !== undefined ? String(payload.estado).toUpperCase() : current.estado;

  if (!['ACTIVA', 'INACTIVA'].includes(estado)) {
    throw new ApiError(400, "El campo 'estado' debe ser 'ACTIVA' o 'INACTIVA'.", 'VALIDATION_ERROR');
  }

  const duplicate = db
    .prepare('SELECT id FROM fincas WHERE UPPER(codigo) = ? AND id != ?')
    .get(codigo, id);
  if (duplicate) {
    throw new ApiError(409, `Ya existe otra finca con el código '${codigo}'.`, 'DUPLICATE_CODE');
  }

  // No permitir reducir el área de la finca por debajo del área asignada a lotes activos
  const assignedLotes = db
    .prepare("SELECT COALESCE(SUM(area_total_ha), 0) AS total FROM lotes WHERE finca_id = ? AND estado = 'ACTIVO'")
    .get(id).total;

  if (roundHa(areaTotalHa) < roundHa(assignedLotes)) {
    throw new ApiError(
      400,
      `El área total (${areaTotalHa} ha) no puede ser menor que la suma de sus lotes activos (${roundHa(assignedLotes)} ha).`,
      'AREA_CONFLICT'
    );
  }

  db.prepare(
    'UPDATE fincas SET codigo = ?, nombre = ?, ubicacion = ?, area_total_ha = ?, estado = ? WHERE id = ?'
  ).run(codigo, nombre, ubicacion, areaTotalHa, estado, id);

  return getFincaOrThrow(id);
}

/** Realiza eliminación lógica cambiando el estado de la finca a INACTIVA. */
function softDeleteFinca(id) {
  const current = getFincaOrThrow(id);
  if (current.estado === 'INACTIVA') {
    return current;
  }
  const db = getDb();
  db.prepare("UPDATE fincas SET estado = 'INACTIVA' WHERE id = ?").run(id);
  return getFincaOrThrow(id);
}

/** Lista los lotes pertenecientes a una finca (activos por defecto). */
function getFincaLotes(fincaId, filters = {}) {
  getFincaOrThrow(fincaId);
  const db = getDb();
  if (filters.incluirInactivos === 'true') {
    return db.prepare('SELECT * FROM lotes WHERE finca_id = ? ORDER BY id ASC').all(fincaId);
  }
  return db.prepare("SELECT * FROM lotes WHERE finca_id = ? AND estado = 'ACTIVO' ORDER BY id ASC").all(fincaId);
}

/** Consolida estructura, distribución de hectáreas y producción por etapa de una finca. */
function getFincaResumen(fincaId) {
  const finca = getFincaOrThrow(fincaId);
  const db = getDb();

  const lotesStats = db
    .prepare(
      `SELECT COUNT(*) AS total_lotes,
              COALESCE(SUM(area_total_ha), 0) AS area_en_lotes_ha
       FROM lotes
       WHERE finca_id = ? AND estado = 'ACTIVO'`
    )
    .get(fincaId);

  const areaStats = db
    .prepare(
      `SELECT COUNT(s.id) AS total_secciones,
              COALESCE(SUM(s.area_total_ha), 0) AS area_en_secciones_ha,
              COALESCE(SUM(s.area_sin_preparar_ha), 0) AS area_sin_preparar_ha,
              COALESCE(SUM(s.area_preparada_ha), 0) AS area_preparada_ha,
              COALESCE(SUM(s.area_sembrada_ha), 0) AS area_sembrada_ha,
              COALESCE(SUM(s.area_disponible_ha), 0) AS area_disponible_ha
       FROM secciones s
       INNER JOIN lotes l ON l.id = s.lote_id
       WHERE l.finca_id = ? AND l.estado = 'ACTIVO' AND s.estado = 'ACTIVA'`
    )
    .get(fincaId);

  const etapas = db
    .prepare(
      `SELECT ep.id AS etapa_id,
              ep.nombre AS etapa,
              COUNT(DISTINCT s.id) AS cantidad_secciones,
              COUNT(up.id) AS cantidad_unidades_productivas,
              COALESCE(SUM(up.area_sembrada_ha), 0) AS area_sembrada_ha
       FROM unidades_productivas up
       INNER JOIN secciones s ON s.id = up.seccion_id
       INNER JOIN lotes l ON l.id = s.lote_id
       INNER JOIN etapas_productivas ep ON ep.id = up.etapa_actual_id
       WHERE l.finca_id = ?
         AND l.estado = 'ACTIVO'
         AND s.estado = 'ACTIVA'
         AND s.area_sembrada_ha > 0
         AND up.estado = 'ACTIVA'
       GROUP BY ep.id, ep.nombre
       ORDER BY ep.orden ASC`
    )
    .all(fincaId);

  return {
    finca,
    resumen_estructura: {
      total_lotes_activos: lotesStats.total_lotes,
      total_secciones_activas: areaStats.total_secciones,
      area_total_finca_ha: roundHa(finca.area_total_ha),
      area_asignada_a_lotes_ha: roundHa(lotesStats.area_en_lotes_ha),
      area_asignada_a_secciones_ha: roundHa(areaStats.area_en_secciones_ha)
    },
    distribucion_areas_ha: {
      sin_preparar: roundHa(areaStats.area_sin_preparar_ha),
      preparada: roundHa(areaStats.area_preparada_ha),
      sembrada: roundHa(areaStats.area_sembrada_ha),
      disponible: roundHa(areaStats.area_disponible_ha)
    },
    produccion_por_etapa: etapas.map((e) => ({
      ...e,
      area_sembrada_ha: roundHa(e.area_sembrada_ha)
    }))
  };
}

module.exports = {
  getFincaOrThrow,
  listFincas,
  createFinca,
  updateFinca,
  softDeleteFinca,
  getFincaLotes,
  getFincaResumen
};
