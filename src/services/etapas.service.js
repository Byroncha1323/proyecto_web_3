const { getDb } = require('../db/connection');
const { ApiError } = require('../utils/ApiError');
const { requireNonEmptyString, roundHa } = require('../utils/validators');

function parsePositiveInt(value, fieldName) {
  const num = Number(value);
  if (value === null || value === undefined || value === '' || !Number.isInteger(num) || num <= 0) {
    throw new ApiError(400, `El campo '${fieldName}' debe ser un número entero mayor que 0.`, 'VALIDATION_ERROR');
  }
  return num;
}

function parseOptionalDuration(value) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  return parsePositiveInt(value, 'duracion_estimada_dias');
}

/** Obtiene una etapa del catálogo por su ID o lanza 404. */
function getEtapaOrThrow(id) {
  const db = getDb();
  const etapa = db.prepare('SELECT * FROM etapas_productivas WHERE id = ?').get(id);
  if (!etapa) {
    throw new ApiError(404, `No se encontró la etapa productiva con id ${id}.`, 'ETAPA_NOT_FOUND');
  }
  return etapa;
}

/** Lista el catálogo de etapas productivas ordenado por secuencia. */
function listEtapas(filters = {}) {
  const db = getDb();
  const { estado, incluirInactivas } = filters;

  if (estado) {
    const normalized = String(estado).toUpperCase();
    if (!['ACTIVA', 'INACTIVA'].includes(normalized)) {
      throw new ApiError(400, "El filtro 'estado' debe ser 'ACTIVA' o 'INACTIVA'.", 'VALIDATION_ERROR');
    }
    return db
      .prepare('SELECT * FROM etapas_productivas WHERE estado = ? ORDER BY orden ASC, id ASC')
      .all(normalized);
  }

  if (incluirInactivas === 'true' || incluirInactivas === true) {
    return db.prepare('SELECT * FROM etapas_productivas ORDER BY orden ASC, id ASC').all();
  }

  return db
    .prepare("SELECT * FROM etapas_productivas WHERE estado = 'ACTIVA' ORDER BY orden ASC, id ASC")
    .all();
}

/** Registra una nueva etapa productiva verificando nombre único. */
function createEtapa(payload) {
  const nombre = requireNonEmptyString(payload?.nombre, 'nombre');
  const descripcion =
    payload?.descripcion !== undefined && payload?.descripcion !== null && String(payload.descripcion).trim() !== ''
      ? String(payload.descripcion).trim()
      : null;
  const orden = parsePositiveInt(payload?.orden, 'orden');
  const duracionEstimadaDias = parseOptionalDuration(payload?.duracion_estimada_dias);
  const estado = payload?.estado ? String(payload.estado).toUpperCase() : 'ACTIVA';

  if (!['ACTIVA', 'INACTIVA'].includes(estado)) {
    throw new ApiError(400, "El campo 'estado' debe ser 'ACTIVA' o 'INACTIVA'.", 'VALIDATION_ERROR');
  }

  const db = getDb();
  const duplicate = db
    .prepare('SELECT id FROM etapas_productivas WHERE LOWER(nombre) = LOWER(?)')
    .get(nombre);
  if (duplicate) {
    throw new ApiError(409, `Ya existe una etapa productiva con el nombre '${nombre}'.`, 'DUPLICATE_NAME');
  }

  const result = db
    .prepare(
      `INSERT INTO etapas_productivas (nombre, descripcion, orden, duracion_estimada_dias, estado)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(nombre, descripcion, orden, duracionEstimadaDias, estado);

  return getEtapaOrThrow(Number(result.lastInsertRowid));
}

/** Actualiza una etapa e impide desactivarla si tiene unidades productivas activas. */
function updateEtapa(id, payload) {
  const current = getEtapaOrThrow(id);
  const db = getDb();

  const nombre =
    payload?.nombre !== undefined ? requireNonEmptyString(payload.nombre, 'nombre') : current.nombre;
  const descripcion =
    payload?.descripcion !== undefined
      ? payload.descripcion === null || String(payload.descripcion).trim() === ''
        ? null
        : String(payload.descripcion).trim()
      : current.descripcion;
  const orden =
    payload?.orden !== undefined ? parsePositiveInt(payload.orden, 'orden') : current.orden;
  const duracionEstimadaDias =
    payload?.duracion_estimada_dias !== undefined
      ? parseOptionalDuration(payload.duracion_estimada_dias)
      : current.duracion_estimada_dias;
  const estado =
    payload?.estado !== undefined ? String(payload.estado).toUpperCase() : current.estado;

  if (!['ACTIVA', 'INACTIVA'].includes(estado)) {
    throw new ApiError(400, "El campo 'estado' debe ser 'ACTIVA' o 'INACTIVA'.", 'VALIDATION_ERROR');
  }

  const duplicate = db
    .prepare('SELECT id FROM etapas_productivas WHERE LOWER(nombre) = LOWER(?) AND id != ?')
    .get(nombre, id);
  if (duplicate) {
    throw new ApiError(409, `Ya existe otra etapa productiva con el nombre '${nombre}'.`, 'DUPLICATE_NAME');
  }

  if (estado === 'INACTIVA') {
    const activeUnits = db.prepare("SELECT COUNT(*) AS total FROM unidades_productivas WHERE etapa_actual_id = ? AND estado = 'ACTIVA'").get(id).total;
    if (activeUnits > 0) {
      throw new ApiError(409, 'La etapa tiene unidades productivas activas asignadas.', 'ETAPA_IN_USE');
    }
  }

  db.prepare(
    `UPDATE etapas_productivas
     SET nombre = ?, descripcion = ?, orden = ?, duracion_estimada_dias = ?, estado = ?
     WHERE id = ?`
  ).run(nombre, descripcion, orden, duracionEstimadaDias, estado, id);

  return getEtapaOrThrow(id);
}

/** Desactiva lógicamente una etapa si no está en uso por unidades productivas activas. */
function softDeleteEtapa(id) {
  const current = getEtapaOrThrow(id);
  if (current.estado === 'INACTIVA') {
    return current;
  }

  const db = getDb();
  const activeUnits = db
    .prepare("SELECT COUNT(*) AS total FROM unidades_productivas WHERE etapa_actual_id = ? AND estado = 'ACTIVA'")
    .get(id).total;

  if (activeUnits > 0) {
    throw new ApiError(
      409,
      `No se puede desactivar la etapa porque tiene ${activeUnits} unidad(es) productiva(s) activa(s) asignada(s).`,
      'ETAPA_IN_USE'
    );
  }

  db.prepare("UPDATE etapas_productivas SET estado = 'INACTIVA' WHERE id = ?").run(id);
  return getEtapaOrThrow(id);
}

/** Agrupa las secciones activas y sus unidades sembradas ubicadas en una etapa determinada. */
function getSeccionesByEtapa(etapaId) {
  const etapa = getEtapaOrThrow(etapaId);
  const db = getDb();

  const rows = db
    .prepare(
      `SELECT
         up.id AS unidad_id,
         up.codigo AS unidad_codigo,
         up.area_sembrada_ha AS unidad_area_sembrada_ha,
         up.fecha_siembra,
         up.observaciones AS unidad_observaciones,
         up.estado AS unidad_estado,
         s.id AS seccion_id,
         s.codigo AS seccion_codigo,
         s.nombre AS seccion_nombre,
         s.area_total_ha AS seccion_area_total_ha,
         s.area_sembrada_ha AS seccion_area_sembrada_ha,
         s.estado_utilizacion AS seccion_estado_utilizacion,
         l.id AS lote_id,
         l.codigo AS lote_codigo,
         l.nombre AS lote_nombre,
         f.id AS finca_id,
         f.codigo AS finca_codigo,
         f.nombre AS finca_nombre
       FROM unidades_productivas up
       INNER JOIN secciones s ON s.id = up.seccion_id
       INNER JOIN lotes l ON l.id = s.lote_id
       INNER JOIN fincas f ON f.id = l.finca_id
       WHERE up.etapa_actual_id = ?
         AND up.estado = 'ACTIVA'
         AND s.estado = 'ACTIVA'
         AND l.estado = 'ACTIVO' AND f.estado = 'ACTIVA'
         AND s.area_sembrada_ha > 0
       ORDER BY f.id ASC, l.id ASC, s.id ASC, up.id ASC`
    )
    .all(etapaId);

  const seccionesMap = new Map();
  let areaTotalEtapa = 0;

  for (const row of rows) {
    areaTotalEtapa += Number(row.unidad_area_sembrada_ha);

    if (!seccionesMap.has(row.seccion_id)) {
      seccionesMap.set(row.seccion_id, {
        seccion_id: row.seccion_id,
        seccion_codigo: row.seccion_codigo,
        seccion_nombre: row.seccion_nombre,
        seccion_area_total_ha: roundHa(row.seccion_area_total_ha),
        seccion_area_sembrada_ha: roundHa(row.seccion_area_sembrada_ha),
        seccion_estado_utilizacion: row.seccion_estado_utilizacion,
        lote: {
          id: row.lote_id,
          codigo: row.lote_codigo,
          nombre: row.lote_nombre
        },
        finca: {
          id: row.finca_id,
          codigo: row.finca_codigo,
          nombre: row.finca_nombre
        },
        area_en_etapa_ha: 0,
        unidades_productivas: []
      });
    }

    const secEntry = seccionesMap.get(row.seccion_id);
    secEntry.area_en_etapa_ha = roundHa(secEntry.area_en_etapa_ha + Number(row.unidad_area_sembrada_ha));
    secEntry.unidades_productivas.push({
      id: row.unidad_id,
      codigo: row.unidad_codigo,
      area_sembrada_ha: roundHa(row.unidad_area_sembrada_ha),
      fecha_siembra: row.fecha_siembra,
      observaciones: row.unidad_observaciones,
      estado: row.unidad_estado
    });
  }

  const secciones = Array.from(seccionesMap.values());

  return {
    etapa,
    total_secciones: secciones.length,
    total_unidades_productivas: rows.length,
    area_total_etapa_ha: roundHa(areaTotalEtapa),
    secciones
  };
}

module.exports = {
  listEtapas,
  getEtapaOrThrow,
  createEtapa,
  updateEtapa,
  softDeleteEtapa,
  getSeccionesByEtapa
};
