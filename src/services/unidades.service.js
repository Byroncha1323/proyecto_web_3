const { getDb, runInTransaction } = require('../db/connection');
const { ApiError } = require('../utils/ApiError');
const { parsePositiveId, requireNonEmptyString, requireValidArea, roundHa } = require('../utils/validators');

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Valida que una fecha exista en el calendario con formato estricto YYYY-MM-DD. */
function requireIsoDate(value, fieldName) {
  const clean = requireNonEmptyString(value, fieldName);
  if (!ISO_DATE_REGEX.test(clean) || Number.isNaN(Date.parse(`${clean}T00:00:00Z`)) || new Date(`${clean}T00:00:00Z`).toISOString().slice(0, 10) !== clean) {
    throw new ApiError(
      400,
      `El campo '${fieldName}' debe tener formato válido YYYY-MM-DD.`,
      'VALIDATION_ERROR'
    );
  }
  return clean;
}

function formatUnidadRow(row) {
  return {
    id: row.id,
    codigo: row.codigo,
    area_sembrada_ha: roundHa(row.area_sembrada_ha),
    fecha_siembra: row.fecha_siembra,
    observaciones: row.observaciones,
    estado: row.estado,
    fecha_registro: row.fecha_registro,
    seccion_id: row.seccion_id,
    etapa_actual_id: row.etapa_actual_id,
    etapa_actual: {
      id: row.etapa_actual_id,
      nombre: row.etapa_nombre,
      orden: row.etapa_orden,
      duracion_estimada_dias: row.etapa_duracion_estimada_dias,
      fecha_inicio_etapa: row.historial_fecha_inicio || null
    },
    seccion: {
      id: row.seccion_id,
      codigo: row.seccion_codigo,
      nombre: row.seccion_nombre,
      area_sembrada_ha: roundHa(row.seccion_area_sembrada_ha),
      estado: row.seccion_estado
    },
    lote: {
      id: row.lote_id,
      codigo: row.lote_codigo,
      nombre: row.lote_nombre,
      estado: row.lote_estado
    },
    finca: {
      id: row.finca_id,
      codigo: row.finca_codigo,
      nombre: row.finca_nombre,
      estado: row.finca_estado
    }
  };
}

const BASE_UNIDAD_SELECT = `
  SELECT
    up.*,
    ep.nombre AS etapa_nombre,
    ep.orden AS etapa_orden,
    ep.duracion_estimada_dias AS etapa_duracion_estimada_dias,
    s.codigo AS seccion_codigo,
    s.nombre AS seccion_nombre,
    s.area_sembrada_ha AS seccion_area_sembrada_ha,
    s.estado AS seccion_estado,
    l.id AS lote_id,
    l.codigo AS lote_codigo,
    l.nombre AS lote_nombre,
    l.estado AS lote_estado,
    f.id AS finca_id,
    f.codigo AS finca_codigo,
    f.nombre AS finca_nombre,
    f.estado AS finca_estado,
    (
      SELECT h.fecha_inicio
      FROM historial_etapas h
      WHERE h.unidad_productiva_id = up.id AND h.estado_registro = 'ACTIVA'
      ORDER BY h.id DESC
      LIMIT 1
    ) AS historial_fecha_inicio
  FROM unidades_productivas up
  INNER JOIN etapas_productivas ep ON ep.id = up.etapa_actual_id
  INNER JOIN secciones s ON s.id = up.seccion_id
  INNER JOIN lotes l ON l.id = s.lote_id
  INNER JOIN fincas f ON f.id = l.finca_id
`;

/** Obtiene una unidad productiva con su etapa actual y jerarquía, o lanza 404. */
function getUnidadOrThrow(id) {
  const db = getDb();
  const row = db.prepare(`${BASE_UNIDAD_SELECT} WHERE up.id = ?`).get(id);
  if (!row) {
    throw new ApiError(404, `No se encontró la unidad productiva con id ${id}.`, 'UNIDAD_NOT_FOUND');
  }
  return formatUnidadRow(row);
}

/** Lista unidades productivas de jerarquías activas con área sembrada positiva. */
function listUnidades(filters = {}) {
  const db = getDb();
  const conditions = ["s.area_sembrada_ha > 0", "s.estado = 'ACTIVA'", "l.estado = 'ACTIVO'", "f.estado = 'ACTIVA'"];
  const params = [];

  if (filters.seccionId !== undefined && filters.seccionId !== '') {
    const seccionId = parsePositiveId(filters.seccionId, 'seccionId');
    conditions.push('up.seccion_id = ?');
    params.push(seccionId);
  }

  if (filters.etapaId !== undefined && filters.etapaId !== '') {
    const etapaId = parsePositiveId(filters.etapaId, 'etapaId');
    conditions.push('up.etapa_actual_id = ?');
    params.push(etapaId);
  }

  if (filters.estado !== undefined && filters.estado !== '') {
    const estado = String(filters.estado).toUpperCase();
    if (!['ACTIVA', 'FINALIZADA', 'INACTIVA'].includes(estado)) {
      throw new ApiError(
        400,
        "El filtro 'estado' debe ser 'ACTIVA', 'FINALIZADA' o 'INACTIVA'.",
        'VALIDATION_ERROR'
      );
    }
    conditions.push('up.estado = ?');
    params.push(estado);
  } else {
    conditions.push("up.estado = 'ACTIVA'");
  }

  const sql = `${BASE_UNIDAD_SELECT} WHERE ${conditions.join(' AND ')} ORDER BY up.id ASC`;
  return db.prepare(sql).all(...params).map(formatUnidadRow);
}

/** Crea una unidad productiva sobre área sembrada disponible y registra su historial inicial en transacción. */
function createUnidadProductiva(payload, userId) {
  const seccionId = parsePositiveId(payload?.seccion_id, 'seccion_id');
  const etapaActualId = parsePositiveId(
    payload?.etapa_actual_id !== undefined ? payload.etapa_actual_id : payload?.etapa_id,
    'etapa_actual_id'
  );
  const codigo = requireNonEmptyString(payload?.codigo, 'codigo').toUpperCase();
  const areaSembradaHa = requireValidArea(payload?.area_sembrada_ha, 'area_sembrada_ha');
  const fechaSiembra = requireIsoDate(payload?.fecha_siembra, 'fecha_siembra');
  const observaciones =
    payload?.observaciones !== undefined && payload?.observaciones !== null && String(payload.observaciones).trim() !== ''
      ? String(payload.observaciones).trim()
      : null;

  const db = getDb();

  const seccion = db.prepare('SELECT s.*, l.estado AS lote_estado, f.estado AS finca_estado FROM secciones s JOIN lotes l ON l.id = s.lote_id JOIN fincas f ON f.id = l.finca_id WHERE s.id = ?').get(seccionId);
  if (!seccion) {
    throw new ApiError(404, `No se encontró la sección con id ${seccionId}.`, 'SECCION_NOT_FOUND');
  }

  if (seccion.estado !== 'ACTIVA' || seccion.lote_estado !== 'ACTIVO' || seccion.finca_estado !== 'ACTIVA') {
    throw new ApiError(
      400,
      `La sección '${seccion.codigo}' o su lote/finca está inactivo y no admite unidades productivas.`,
      'SECCION_INACTIVA'
    );
  }

  if (roundHa(seccion.area_sembrada_ha) <= 0) {
    throw new ApiError(
      400,
      `La sección '${seccion.codigo}' no tiene área sembrada (area_sembrada_ha = 0). Solo secciones con area_sembrada_ha > 0 pueden tener unidades productivas.`,
      'SECCION_SIN_AREA_SEMBRADA'
    );
  }

  const areaAsignadaActual = db
    .prepare(
      "SELECT COALESCE(SUM(area_sembrada_ha), 0) AS total FROM unidades_productivas WHERE seccion_id = ? AND estado = 'ACTIVA'"
    )
    .get(seccionId).total;

  const nuevaSuma = roundHa(Number(areaAsignadaActual) + areaSembradaHa);
  const limiteSeccion = roundHa(seccion.area_sembrada_ha);

  if (nuevaSuma > limiteSeccion) {
    const disponible = roundHa(limiteSeccion - Number(areaAsignadaActual));
    throw new ApiError(
      400,
      `El área solicitada (${areaSembradaHa} ha) supera el área sembrada disponible de la sección '${seccion.codigo}' (sembrada: ${limiteSeccion} ha, asignada: ${roundHa(areaAsignadaActual)} ha, disponible: ${disponible} ha).`,
      'AREA_EXCEDIDA'
    );
  }

  const duplicateCode = db
    .prepare('SELECT id FROM unidades_productivas WHERE seccion_id = ? AND UPPER(codigo) = ?')
    .get(seccionId, codigo);
  if (duplicateCode) {
    throw new ApiError(
      409,
      `Ya existe una unidad productiva con el código '${codigo}' en la sección '${seccion.codigo}'.`,
      'DUPLICATE_CODE'
    );
  }

  const etapa = db.prepare('SELECT * FROM etapas_productivas WHERE id = ?').get(etapaActualId);
  if (!etapa) {
    throw new ApiError(404, `No se encontró la etapa productiva con id ${etapaActualId}.`, 'ETAPA_NOT_FOUND');
  }
  if (etapa.estado !== 'ACTIVA') {
    throw new ApiError(
      400,
      `La etapa productiva '${etapa.nombre}' está INACTIVA y no puede asignarse.`,
      'ETAPA_INACTIVA'
    );
  }

  const newUnidadId = runInTransaction(db, () => {
    const insertUnidad = db
      .prepare(
        `INSERT INTO unidades_productivas (
           seccion_id, etapa_actual_id, codigo, area_sembrada_ha, fecha_siembra, observaciones, estado
         ) VALUES (?, ?, ?, ?, ?, ?, 'ACTIVA')`
      )
      .run(seccionId, etapaActualId, codigo, areaSembradaHa, fechaSiembra, observaciones);

    const unidadId = Number(insertUnidad.lastInsertRowid);

    db.prepare(
      `INSERT INTO historial_etapas (
         unidad_productiva_id, seccion_id, etapa_id, fecha_inicio, fecha_fin, observaciones, estado_registro, registrado_por
       ) VALUES (?, ?, ?, ?, NULL, ?, 'ACTIVA', ?)`
    ).run(unidadId, seccionId, etapaActualId, fechaSiembra, observaciones, userId || null);

    return unidadId;
  });

  return getUnidadOrThrow(newUnidadId);
}

/** Cambia la etapa de una unidad en transacción atómica cerrando el historial previo y abriendo el nuevo. */
function cambiarEtapaUnidad(unidadId, payload, userId) {
  const unidad = getUnidadOrThrow(unidadId);

  if (unidad.estado !== 'ACTIVA' || unidad.seccion.estado !== 'ACTIVA' || unidad.lote.estado !== 'ACTIVO' || unidad.finca.estado !== 'ACTIVA' || unidad.seccion.area_sembrada_ha <= 0) {
    throw new ApiError(
      400,
      `La unidad productiva '${unidad.codigo}' o su sección/lote/finca no está activo o carece de área sembrada.`,
      'UNIDAD_INACTIVA'
    );
  }

  const rawEtapaId = payload?.etapa_id !== undefined ? payload.etapa_id : payload?.etapa_actual_id;
  const nuevaEtapaId = parsePositiveId(rawEtapaId, 'etapa_id');

  const db = getDb();
  const nuevaEtapa = db.prepare('SELECT * FROM etapas_productivas WHERE id = ?').get(nuevaEtapaId);
  if (!nuevaEtapa) {
    throw new ApiError(404, `No se encontró la etapa productiva con id ${nuevaEtapaId}.`, 'ETAPA_NOT_FOUND');
  }
  if (nuevaEtapa.estado !== 'ACTIVA') {
    throw new ApiError(
      400,
      `La etapa productiva '${nuevaEtapa.nombre}' está INACTIVA.`,
      'ETAPA_INACTIVA'
    );
  }

  if (nuevaEtapaId === unidad.etapa_actual_id) {
    throw new ApiError(
      400,
      `La unidad productiva '${unidad.codigo}' ya se encuentra en la etapa '${nuevaEtapa.nombre}'.`,
      'SAME_ETAPA'
    );
  }

  const rawFecha = payload?.fecha_cambio !== undefined ? payload.fecha_cambio : payload?.fecha_inicio;
  const fechaCambio =
    rawFecha !== undefined && rawFecha !== null && String(rawFecha).trim() !== ''
      ? requireIsoDate(rawFecha, 'fecha_cambio')
      : new Date().toISOString().slice(0, 10);

  const observaciones =
    payload?.observaciones !== undefined && payload?.observaciones !== null && String(payload.observaciones).trim() !== ''
      ? String(payload.observaciones).trim()
      : null;

  const registroActivo = db
    .prepare(
      `SELECT id, fecha_inicio
       FROM historial_etapas
       WHERE unidad_productiva_id = ? AND estado_registro = 'ACTIVA'
       ORDER BY id DESC
       LIMIT 1`
    )
    .get(unidadId);

  if (registroActivo && fechaCambio < registroActivo.fecha_inicio) {
    throw new ApiError(
      400,
      `La fecha de cambio (${fechaCambio}) no puede ser anterior al inicio de la etapa actual (${registroActivo.fecha_inicio}).`,
      'INVALID_DATE_RANGE'
    );
  }

  runInTransaction(db, () => {
    db.prepare(
      `UPDATE historial_etapas
       SET estado_registro = 'FINALIZADA',
           fecha_fin = ?
       WHERE unidad_productiva_id = ? AND estado_registro = 'ACTIVA'`
    ).run(fechaCambio, unidadId);

    db.prepare(
      `INSERT INTO historial_etapas (
         unidad_productiva_id, seccion_id, etapa_id, fecha_inicio, fecha_fin, observaciones, estado_registro, registrado_por
       ) VALUES (?, ?, ?, ?, NULL, ?, 'ACTIVA', ?)`
    ).run(unidadId, unidad.seccion_id, nuevaEtapaId, fechaCambio, observaciones, userId || null);

    db.prepare(
      `UPDATE unidades_productivas
       SET etapa_actual_id = ?
       WHERE id = ?`
    ).run(nuevaEtapaId, unidadId);
  });

  return getUnidadOrThrow(unidadId);
}

/** Consulta el historial cronológico completo de etapas productivas de una unidad. */
function getHistorialUnidad(unidadId) {
  const unidad = getUnidadOrThrow(unidadId);
  const db = getDb();

  const historial = db
    .prepare(
      `SELECT
         h.id,
         h.unidad_productiva_id,
         h.seccion_id,
         h.etapa_id,
         ep.nombre AS etapa_nombre,
         ep.orden AS etapa_orden,
         ep.duracion_estimada_dias AS etapa_duracion_estimada_dias,
         h.fecha_inicio,
         h.fecha_fin,
         h.observaciones,
         h.estado_registro,
         h.registrado_por,
         u.nombre AS registrado_por_nombre,
         h.fecha_registro
       FROM historial_etapas h
       INNER JOIN etapas_productivas ep ON ep.id = h.etapa_id
       LEFT JOIN usuarios u ON u.id = h.registrado_por
       WHERE h.unidad_productiva_id = ?
       ORDER BY h.fecha_inicio ASC, h.id ASC`
    )
    .all(unidadId);

  return {
    unidad_productiva: unidad,
    etapa_actual: unidad.etapa_actual,
    total_registros: historial.length,
    historial
  };
}

module.exports = {
  listUnidades,
  getUnidadOrThrow,
  createUnidadProductiva,
  cambiarEtapaUnidad,
  getHistorialUnidad
};
