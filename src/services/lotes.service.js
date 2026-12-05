const { getDb } = require('../db/connection');
const { ApiError } = require('../utils/ApiError');
const {
  parsePositiveId,
  requireNonEmptyString,
  requireValidArea,
  roundHa
} = require('../utils/validators');

/** Obtiene un lote por su ID o lanza 404 si no existe. */
function getLoteOrThrow(id) {
  const db = getDb();
  const lote = db.prepare('SELECT * FROM lotes WHERE id = ?').get(id);
  if (!lote) {
    throw new ApiError(404, `No se encontró el lote con id ${id}.`, 'LOTE_NOT_FOUND');
  }
  return lote;
}

/** Lista lotes con filtros opcionales por fincaId, estado o incluirInactivos. */
function listLotes(filters = {}) {
  const db = getDb();
  const { fincaId, estado, incluirInactivos } = filters;
  const conditions = [];
  const params = [];

  if (fincaId !== undefined && fincaId !== '') {
    const parsedFincaId = parsePositiveId(fincaId, 'fincaId');
    conditions.push('finca_id = ?');
    params.push(parsedFincaId);
  }

  if (estado !== undefined && estado !== '') {
    const normalized = String(estado).toUpperCase();
    if (!['ACTIVO', 'INACTIVO'].includes(normalized)) {
      throw new ApiError(400, "El filtro 'estado' debe ser 'ACTIVO' o 'INACTIVO'.", 'VALIDATION_ERROR');
    }
    conditions.push('estado = ?');
    params.push(normalized);
  } else if (incluirInactivos !== 'true' && incluirInactivos !== true) {
    conditions.push("estado = 'ACTIVO'");
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return db.prepare(`SELECT * FROM lotes ${whereClause} ORDER BY id ASC`).all(...params);
}

/** Registra un lote validando finca activa, código único y capacidad disponible. */
function createLote(payload) {
  const fincaId = parsePositiveId(payload?.finca_id, 'finca_id');
  const codigo = requireNonEmptyString(payload?.codigo, 'codigo').toUpperCase();
  const nombre = requireNonEmptyString(payload?.nombre, 'nombre');
  const areaTotalHa = requireValidArea(payload?.area_total_ha, 'area_total_ha');
  const estado = payload?.estado ? String(payload.estado).toUpperCase() : 'ACTIVO';

  if (!['ACTIVO', 'INACTIVO'].includes(estado)) {
    throw new ApiError(400, "El campo 'estado' debe ser 'ACTIVO' o 'INACTIVO'.", 'VALIDATION_ERROR');
  }

  const db = getDb();

  // 1. Validar que la finca exista y esté ACTIVA
  const finca = db.prepare('SELECT * FROM fincas WHERE id = ?').get(fincaId);
  if (!finca) {
    throw new ApiError(404, `No se encontró la finca con id ${fincaId}.`, 'FINCA_NOT_FOUND');
  }
  if (finca.estado !== 'ACTIVA') {
    throw new ApiError(
      400,
      `No se pueden registrar lotes en la finca '${finca.codigo}' porque está INACTIVA.`,
      'FINCA_INACTIVE'
    );
  }

  // 2. Validar que el código no esté duplicado dentro de la misma finca (409)
  const duplicate = db
    .prepare('SELECT id FROM lotes WHERE finca_id = ? AND UPPER(codigo) = ?')
    .get(fincaId, codigo);
  if (duplicate) {
    throw new ApiError(
      409,
      `Ya existe un lote con el código '${codigo}' en la finca ${fincaId}.`,
      'DUPLICATE_CODE'
    );
  }

  // 3. Validar capacidad disponible de la finca (400)
  if (estado === 'ACTIVO') {
    const usedArea = db
      .prepare("SELECT COALESCE(SUM(area_total_ha), 0) AS total FROM lotes WHERE finca_id = ? AND estado = 'ACTIVO'")
      .get(fincaId).total;

    if (roundHa(usedArea + areaTotalHa) > roundHa(finca.area_total_ha)) {
      const disponible = roundHa(finca.area_total_ha - usedArea);
      throw new ApiError(
        400,
        `El área del lote (${areaTotalHa} ha) supera el área disponible de la finca (${disponible} ha de ${roundHa(finca.area_total_ha)} ha).`,
        'AREA_CAPACITY_EXCEEDED'
      );
    }
  }

  const result = db
    .prepare(
      'INSERT INTO lotes (finca_id, codigo, nombre, area_total_ha, estado) VALUES (?, ?, ?, ?, ?)'
    )
    .run(fincaId, codigo, nombre, areaTotalHa, estado);

  return getLoteOrThrow(result.lastInsertRowid);
}

/** Actualiza un lote verificando capacidad de finca padre y área ocupada por secciones activas. */
function updateLote(id, payload) {
  const current = getLoteOrThrow(id);
  const db = getDb();

  const fincaId =
    payload?.finca_id !== undefined ? parsePositiveId(payload.finca_id, 'finca_id') : current.finca_id;
  const codigo =
    payload?.codigo !== undefined ? requireNonEmptyString(payload.codigo, 'codigo').toUpperCase() : current.codigo;
  const nombre =
    payload?.nombre !== undefined ? requireNonEmptyString(payload.nombre, 'nombre') : current.nombre;
  const areaTotalHa =
    payload?.area_total_ha !== undefined
      ? requireValidArea(payload.area_total_ha, 'area_total_ha')
      : current.area_total_ha;
  const estado =
    payload?.estado !== undefined ? String(payload.estado).toUpperCase() : current.estado;

  if (!['ACTIVO', 'INACTIVO'].includes(estado)) {
    throw new ApiError(400, "El campo 'estado' debe ser 'ACTIVO' o 'INACTIVO'.", 'VALIDATION_ERROR');
  }

  // Validar finca destino
  const finca = db.prepare('SELECT * FROM fincas WHERE id = ?').get(fincaId);
  if (!finca) {
    throw new ApiError(404, `No se encontró la finca con id ${fincaId}.`, 'FINCA_NOT_FOUND');
  }
  if (estado === 'ACTIVO' && finca.estado !== 'ACTIVA') {
    throw new ApiError(
      400,
      `La finca '${finca.codigo}' está INACTIVA y no admite lotes activos.`,
      'FINCA_INACTIVE'
    );
  }

  // Validar código único dentro de la finca excluyendo este mismo lote
  const duplicate = db
    .prepare('SELECT id FROM lotes WHERE finca_id = ? AND UPPER(codigo) = ? AND id != ?')
    .get(fincaId, codigo, id);
  if (duplicate) {
    throw new ApiError(
      409,
      `Ya existe otro lote con el código '${codigo}' en la finca ${fincaId}.`,
      'DUPLICATE_CODE'
    );
  }

  // Validar que no supere la capacidad disponible de la finca (excluyendo este lote)
  if (estado === 'ACTIVO') {
    const otherLotesArea = db
      .prepare(
        "SELECT COALESCE(SUM(area_total_ha), 0) AS total FROM lotes WHERE finca_id = ? AND estado = 'ACTIVO' AND id != ?"
      )
      .get(fincaId, id).total;

    if (roundHa(otherLotesArea + areaTotalHa) > roundHa(finca.area_total_ha)) {
      const disponible = roundHa(finca.area_total_ha - otherLotesArea);
      throw new ApiError(
        400,
        `El área del lote (${areaTotalHa} ha) supera el área disponible de la finca (${disponible} ha).`,
        'AREA_CAPACITY_EXCEEDED'
      );
    }
  }

  // Validar que la nueva área no sea menor que la suma de las secciones activas asociadas
  const assignedSecciones = db
    .prepare("SELECT COALESCE(SUM(area_total_ha), 0) AS total FROM secciones WHERE lote_id = ? AND estado = 'ACTIVA'")
    .get(id).total;

  if (roundHa(areaTotalHa) < roundHa(assignedSecciones)) {
    throw new ApiError(
      400,
      `El área del lote (${areaTotalHa} ha) no puede ser menor que la suma de sus secciones activas (${roundHa(assignedSecciones)} ha).`,
      'AREA_CONFLICT'
    );
  }

  db.prepare(
    'UPDATE lotes SET finca_id = ?, codigo = ?, nombre = ?, area_total_ha = ?, estado = ? WHERE id = ?'
  ).run(fincaId, codigo, nombre, areaTotalHa, estado, id);

  return getLoteOrThrow(id);
}

/** Realiza eliminación lógica cambiando el estado del lote a INACTIVO. */
function softDeleteLote(id) {
  const current = getLoteOrThrow(id);
  if (current.estado === 'INACTIVO') {
    return current;
  }
  const db = getDb();
  db.prepare("UPDATE lotes SET estado = 'INACTIVO' WHERE id = ?").run(id);
  return getLoteOrThrow(id);
}

/** Consulta las secciones asociadas a un lote (activas por defecto). */
function getLoteSecciones(loteId, filters = {}) {
  getLoteOrThrow(loteId);
  const db = getDb();
  if (filters.incluirInactivas === 'true' || filters.incluirInactivas === true) {
    return db.prepare('SELECT * FROM secciones WHERE lote_id = ? ORDER BY id ASC').all(loteId);
  }
  return db
    .prepare("SELECT * FROM secciones WHERE lote_id = ? AND estado = 'ACTIVA' ORDER BY id ASC")
    .all(loteId);
}

/** Genera el resumen de estructura y distribución de hectáreas de un lote. */
function getLoteResumen(loteId) {
  const lote = getLoteOrThrow(loteId);
  const db = getDb();

  const stats = db
    .prepare(
      `SELECT COUNT(*) AS total_secciones,
              COALESCE(SUM(area_total_ha), 0) AS area_en_secciones_ha,
              COALESCE(SUM(area_sin_preparar_ha), 0) AS area_sin_preparar_ha,
              COALESCE(SUM(area_preparada_ha), 0) AS area_preparada_ha,
              COALESCE(SUM(area_sembrada_ha), 0) AS area_sembrada_ha,
              COALESCE(SUM(area_disponible_ha), 0) AS area_disponible_ha
       FROM secciones
       WHERE lote_id = ? AND estado = 'ACTIVA'`
    )
    .get(loteId);

  const areaAsignadaSecciones = roundHa(stats.area_en_secciones_ha);
  const areaSinAsignarASecciones = roundHa(lote.area_total_ha - areaAsignadaSecciones);

  return {
    lote,
    resumen_estructura: {
      total_secciones_activas: stats.total_secciones,
      area_total_lote_ha: roundHa(lote.area_total_ha),
      area_asignada_a_secciones_ha: areaAsignadaSecciones,
      area_sin_asignar_a_secciones_ha: areaSinAsignarASecciones
    },
    distribucion_areas_ha: {
      sin_preparar: roundHa(stats.area_sin_preparar_ha),
      preparada: roundHa(stats.area_preparada_ha),
      sembrada: roundHa(stats.area_sembrada_ha),
      disponible: roundHa(stats.area_disponible_ha)
    }
  };
}

module.exports = {
  listLotes,
  getLoteOrThrow,
  createLote,
  updateLote,
  softDeleteLote,
  getLoteSecciones,
  getLoteResumen
};