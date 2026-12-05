const { getDb } = require('../db/connection');
const { ApiError } = require('../utils/ApiError');
const {
  parsePositiveId,
  requireNonEmptyString,
  requireValidArea,
  roundHa
} = require('../utils/validators');

/** Calcula el estado de utilización de una sección según sus áreas positivas. */
function calcularEstadoUtilizacion(seccion, areas) {
  if (seccion.estado === 'INACTIVA') {
    return 'INACTIVA';
  }

  const sinPreparar = roundHa(areas.area_sin_preparar_ha);
  const preparada = roundHa(areas.area_preparada_ha);
  const sembrada = roundHa(areas.area_sembrada_ha);
  const disponible = roundHa(areas.area_disponible_ha);

  const positivas = [
    sinPreparar > 0 ? 'SIN_PREPARAR' : null,
    preparada > 0 ? 'PREPARADA' : null,
    sembrada > 0 ? 'EN_PRODUCCION' : null,
    disponible > 0 ? 'DISPONIBLE' : null
  ].filter(Boolean);

  if (positivas.length === 0) {
    return 'DISPONIBLE';
  }
  if (positivas.length === 1) {
    return positivas[0];
  }
  return 'MIXTA';
}

/** Obtiene una sección con los datos de su lote y finca padre, o lanza 404. */
function getSeccionOrThrow(id) {
  const db = getDb();
  const seccion = db
    .prepare(
      `SELECT s.*,
              l.codigo AS lote_codigo,
              l.nombre AS lote_nombre,
              l.area_total_ha AS lote_area_total_ha,
              l.estado AS lote_estado,
              f.id AS finca_id,
              f.codigo AS finca_codigo,
              f.nombre AS finca_nombre,
              f.estado AS finca_estado
       FROM secciones s
       INNER JOIN lotes l ON l.id = s.lote_id
       INNER JOIN fincas f ON f.id = l.finca_id
       WHERE s.id = ?`
    )
    .get(id);

  if (!seccion) {
    throw new ApiError(404, `No se encontró la sección con id ${id}.`, 'SECCION_NOT_FOUND');
  }
  return seccion;
}

/** Lista secciones con filtros por lote, finca, estado y condición productiva. */
function listSecciones(filters = {}) {
  const db = getDb();
  const { loteId, fincaId, condicion, estado, incluirInactivas } = filters;
  const conditions = [];
  const params = [];

  if (loteId !== undefined && loteId !== '') {
    const parsedLoteId = parsePositiveId(loteId, 'loteId');
    conditions.push('s.lote_id = ?');
    params.push(parsedLoteId);
  }

  if (fincaId !== undefined && fincaId !== '') {
    const parsedFincaId = parsePositiveId(fincaId, 'fincaId');
    conditions.push('l.finca_id = ?');
    params.push(parsedFincaId);
  }

  if (estado !== undefined && estado !== '') {
    const normalizedEstado = String(estado).toUpperCase();
    if (!['ACTIVA', 'INACTIVA'].includes(normalizedEstado)) {
      throw new ApiError(400, "El filtro 'estado' debe ser 'ACTIVA' o 'INACTIVA'.", 'VALIDATION_ERROR');
    }
    conditions.push('s.estado = ?');
    params.push(normalizedEstado);
  } else if (incluirInactivas !== 'true' && incluirInactivas !== true) {
    conditions.push("s.estado = 'ACTIVA'");
  }

  if (condicion !== undefined && condicion !== '') {
    const normalizedCond = String(condicion).toLowerCase().trim();
    switch (normalizedCond) {
      case 'sin_preparar':
        conditions.push('s.area_sin_preparar_ha > 0');
        break;
      case 'preparada':
        conditions.push('s.area_preparada_ha > 0');
        break;
      case 'sembrada':
        conditions.push('s.area_sembrada_ha > 0');
        break;
      case 'disponible':
        conditions.push('s.area_disponible_ha > 0');
        break;
      case 'en_produccion':
        conditions.push("s.estado = 'ACTIVA' AND l.estado = 'ACTIVO' AND f.estado = 'ACTIVA' AND s.area_sembrada_ha > 0");
        break;
      default:
        throw new ApiError(
          400,
          "El filtro 'condicion' debe ser: sin_preparar, preparada, sembrada, disponible o en_produccion.",
          'VALIDATION_ERROR'
        );
    }
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return db
    .prepare(
      `SELECT s.*,
              l.codigo AS lote_codigo,
              l.nombre AS lote_nombre,
              l.finca_id,
              f.codigo AS finca_codigo,
              f.nombre AS finca_nombre,
              f.estado AS finca_estado
       FROM secciones s
       INNER JOIN lotes l ON l.id = s.lote_id
       INNER JOIN fincas f ON f.id = l.finca_id
       ${whereClause}
       ORDER BY s.id ASC`
    )
    .all(...params);
}

/** Valida que las 4 categorías de área sean >= 0 y su suma no supere area_total_ha. */
function validarDistribucionAreas(areaTotalHa, areas) {
  const sinPreparar = requireValidArea(areas.area_sin_preparar_ha, 'area_sin_preparar_ha', { allowZero: true });
  const preparada = requireValidArea(areas.area_preparada_ha, 'area_preparada_ha', { allowZero: true });
  const sembrada = requireValidArea(areas.area_sembrada_ha, 'area_sembrada_ha', { allowZero: true });
  const disponible = requireValidArea(areas.area_disponible_ha, 'area_disponible_ha', { allowZero: true });

  const sumaClasificada = roundHa(sinPreparar + preparada + sembrada + disponible);
  if (sumaClasificada > roundHa(areaTotalHa)) {
    throw new ApiError(
      400,
      `La suma de las áreas clasificadas (${sumaClasificada} ha) supera el área total de la sección (${roundHa(areaTotalHa)} ha). No se permite doble contabilidad.`,
      'AREA_DISTRIBUTION_EXCEEDED'
    );
  }

  return {
    area_sin_preparar_ha: sinPreparar,
    area_preparada_ha: preparada,
    area_sembrada_ha: sembrada,
    area_disponible_ha: disponible
  };
}

/** Registra una sección dentro de un lote activo respetando su capacidad disponible. */
function createSeccion(payload) {
  const loteId = parsePositiveId(payload?.lote_id, 'lote_id');
  const codigo = requireNonEmptyString(payload?.codigo, 'codigo').toUpperCase();
  const nombre = requireNonEmptyString(payload?.nombre, 'nombre');
  const areaTotalHa = requireValidArea(payload?.area_total_ha, 'area_total_ha');
  const estado = payload?.estado ? String(payload.estado).toUpperCase() : 'ACTIVA';

  if (!['ACTIVA', 'INACTIVA'].includes(estado)) {
    throw new ApiError(400, "El campo 'estado' debe ser 'ACTIVA' o 'INACTIVA'.", 'VALIDATION_ERROR');
  }

  const db = getDb();

  // 1. Validar que el lote exista y esté ACTIVO
  const lote = db.prepare('SELECT l.*, f.estado AS finca_estado FROM lotes l JOIN fincas f ON f.id = l.finca_id WHERE l.id = ?').get(loteId);
  if (!lote) {
    throw new ApiError(404, `No se encontró el lote con id ${loteId}.`, 'LOTE_NOT_FOUND');
  }
  if (lote.estado !== 'ACTIVO' || lote.finca_estado !== 'ACTIVA') {
    throw new ApiError(
      400,
      `No se pueden registrar secciones en el lote '${lote.codigo}' porque el lote o su finca está inactivo.`,
      'LOTE_INACTIVE'
    );
  }

  // 2. Validar código único dentro del lote
  const duplicate = db
    .prepare('SELECT id FROM secciones WHERE lote_id = ? AND UPPER(codigo) = ?')
    .get(loteId, codigo);
  if (duplicate) {
    throw new ApiError(
      409,
      `Ya existe una sección con el código '${codigo}' en el lote ${loteId}.`,
      'DUPLICATE_CODE'
    );
  }

  // 3. Validar capacidad disponible del lote
  if (estado === 'ACTIVA') {
    const usedArea = db
      .prepare("SELECT COALESCE(SUM(area_total_ha), 0) AS total FROM secciones WHERE lote_id = ? AND estado = 'ACTIVA'")
      .get(loteId).total;

    if (roundHa(usedArea + areaTotalHa) > roundHa(lote.area_total_ha)) {
      const disponibleLote = roundHa(lote.area_total_ha - usedArea);
      throw new ApiError(
        400,
        `El área de la sección (${areaTotalHa} ha) supera el área disponible del lote (${disponibleLote} ha de ${roundHa(lote.area_total_ha)} ha).`,
        'AREA_CAPACITY_EXCEEDED'
      );
    }
  }

  // 4. Validar distribución inicial de áreas (si no se envía nada, queda todo disponible)
  const hasAnyAreaField =
    payload?.area_sin_preparar_ha !== undefined ||
    payload?.area_preparada_ha !== undefined ||
    payload?.area_sembrada_ha !== undefined ||
    payload?.area_disponible_ha !== undefined;

  const areasValidas = validarDistribucionAreas(areaTotalHa, {
    area_sin_preparar_ha: payload?.area_sin_preparar_ha ?? 0,
    area_preparada_ha: payload?.area_preparada_ha ?? 0,
    area_sembrada_ha: payload?.area_sembrada_ha ?? 0,
    area_disponible_ha: hasAnyAreaField ? (payload?.area_disponible_ha ?? 0) : areaTotalHa
  });

  const estadoUtilizacion = calcularEstadoUtilizacion({ estado }, areasValidas);

  const result = db
    .prepare(
      `INSERT INTO secciones (
        lote_id, codigo, nombre, area_total_ha,
        area_sin_preparar_ha, area_preparada_ha, area_sembrada_ha, area_disponible_ha,
        estado_utilizacion, estado
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      loteId,
      codigo,
      nombre,
      areaTotalHa,
      areasValidas.area_sin_preparar_ha,
      areasValidas.area_preparada_ha,
      areasValidas.area_sembrada_ha,
      areasValidas.area_disponible_ha,
      estadoUtilizacion,
      estado
    );

  return getSeccionOrThrow(result.lastInsertRowid);
}

/** Actualiza datos y/o áreas de una sección manteniendo coherencia con lote y unidades activas. */
function updateSeccion(id, payload) {
  const current = getSeccionOrThrow(id);
  const db = getDb();

  const loteId =
    payload?.lote_id !== undefined ? parsePositiveId(payload.lote_id, 'lote_id') : current.lote_id;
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

  if (!['ACTIVA', 'INACTIVA'].includes(estado)) {
    throw new ApiError(400, "El campo 'estado' debe ser 'ACTIVA' o 'INACTIVA'.", 'VALIDATION_ERROR');
  }

  // Validar lote destino
  const lote = db.prepare('SELECT l.*, f.estado AS finca_estado FROM lotes l JOIN fincas f ON f.id = l.finca_id WHERE l.id = ?').get(loteId);
  if (!lote) {
    throw new ApiError(404, `No se encontró el lote con id ${loteId}.`, 'LOTE_NOT_FOUND');
  }
  if (estado === 'ACTIVA' && (lote.estado !== 'ACTIVO' || lote.finca_estado !== 'ACTIVA')) {
    throw new ApiError(
      400,
      `El lote '${lote.codigo}' o su finca está inactivo y no admite secciones activas.`,
      'LOTE_INACTIVE'
    );
  }

  // Validar código único dentro del lote excluyendo esta sección
  const duplicate = db
    .prepare('SELECT id FROM secciones WHERE lote_id = ? AND UPPER(codigo) = ? AND id != ?')
    .get(loteId, codigo, id);
  if (duplicate) {
    throw new ApiError(
      409,
      `Ya existe otra sección con el código '${codigo}' en el lote ${loteId}.`,
      'DUPLICATE_CODE'
    );
  }

  // Validar que no supere la capacidad del lote (excluyendo esta sección)
  if (estado === 'ACTIVA') {
    const otherSeccionesArea = db
      .prepare(
        "SELECT COALESCE(SUM(area_total_ha), 0) AS total FROM secciones WHERE lote_id = ? AND estado = 'ACTIVA' AND id != ?"
      )
      .get(loteId, id).total;

    if (roundHa(otherSeccionesArea + areaTotalHa) > roundHa(lote.area_total_ha)) {
      const disponibleLote = roundHa(lote.area_total_ha - otherSeccionesArea);
      throw new ApiError(
        400,
        `El área de la sección (${areaTotalHa} ha) supera el área disponible del lote (${disponibleLote} ha).`,
        'AREA_CAPACITY_EXCEEDED'
      );
    }
  }

  const areasValidas = validarDistribucionAreas(areaTotalHa, {
    area_sin_preparar_ha: payload?.area_sin_preparar_ha ?? current.area_sin_preparar_ha,
    area_preparada_ha: payload?.area_preparada_ha ?? current.area_preparada_ha,
    area_sembrada_ha: payload?.area_sembrada_ha ?? current.area_sembrada_ha,
    area_disponible_ha: payload?.area_disponible_ha ?? current.area_disponible_ha
  });

  // Validar contra unidades productivas activas
  const unidadesActivasArea = db
    .prepare("SELECT COALESCE(SUM(area_sembrada_ha), 0) AS total FROM unidades_productivas WHERE seccion_id = ? AND estado = 'ACTIVA'")
    .get(id).total;

  if (roundHa(areasValidas.area_sembrada_ha) < roundHa(unidadesActivasArea)) {
    throw new ApiError(
      400,
      `El área sembrada (${areasValidas.area_sembrada_ha} ha) no puede ser menor al área ocupada por unidades productivas activas (${roundHa(unidadesActivasArea)} ha).`,
      'SEMBRADA_BELOW_UNIDADES'
    );
  }

  const estadoUtilizacion = calcularEstadoUtilizacion({ estado }, areasValidas);

  db.prepare(
    `UPDATE secciones
     SET lote_id = ?, codigo = ?, nombre = ?, area_total_ha = ?,
         area_sin_preparar_ha = ?, area_preparada_ha = ?, area_sembrada_ha = ?, area_disponible_ha = ?,
         estado_utilizacion = ?, estado = ?
     WHERE id = ?`
  ).run(
    loteId,
    codigo,
    nombre,
    areaTotalHa,
    areasValidas.area_sin_preparar_ha,
    areasValidas.area_preparada_ha,
    areasValidas.area_sembrada_ha,
    areasValidas.area_disponible_ha,
    estadoUtilizacion,
    estado,
    id
  );

  return getSeccionOrThrow(id);
}

/** Realiza eliminación lógica marcando la sección y su utilización como INACTIVA. */
function softDeleteSeccion(id) {
  const current = getSeccionOrThrow(id);
  if (current.estado === 'INACTIVA') {
    return current;
  }
  const db = getDb();
  db.prepare("UPDATE secciones SET estado = 'INACTIVA', estado_utilizacion = 'INACTIVA' WHERE id = ?").run(id);
  return getSeccionOrThrow(id);
}

/** Redistribuye las áreas de una sección sin doble contabilidad ni descenso bajo unidades activas. */
function updateSeccionAreas(id, payload) {
  const current = getSeccionOrThrow(id);
  const db = getDb();

  const areasValidas = validarDistribucionAreas(current.area_total_ha, {
    area_sin_preparar_ha: payload?.area_sin_preparar_ha ?? current.area_sin_preparar_ha,
    area_preparada_ha: payload?.area_preparada_ha ?? current.area_preparada_ha,
    area_sembrada_ha: payload?.area_sembrada_ha ?? current.area_sembrada_ha,
    area_disponible_ha: payload?.area_disponible_ha ?? current.area_disponible_ha
  });

  // Garantizar que area_sembrada_ha no baje de las unidades productivas activas
  const unidadesActivasArea = db
    .prepare("SELECT COALESCE(SUM(area_sembrada_ha), 0) AS total FROM unidades_productivas WHERE seccion_id = ? AND estado = 'ACTIVA'")
    .get(id).total;

  if (roundHa(areasValidas.area_sembrada_ha) < roundHa(unidadesActivasArea)) {
    throw new ApiError(
      400,
      `No se puede reducir area_sembrada_ha (${areasValidas.area_sembrada_ha} ha) por debajo del área de unidades productivas activas (${roundHa(unidadesActivasArea)} ha).`,
      'SEMBRADA_BELOW_UNIDADES'
    );
  }

  const estadoUtilizacion = calcularEstadoUtilizacion(current, areasValidas);

  db.prepare(
    `UPDATE secciones
     SET area_sin_preparar_ha = ?,
         area_preparada_ha = ?,
         area_sembrada_ha = ?,
         area_disponible_ha = ?,
         estado_utilizacion = ?
     WHERE id = ?`
  ).run(
    areasValidas.area_sin_preparar_ha,
    areasValidas.area_preparada_ha,
    areasValidas.area_sembrada_ha,
    areasValidas.area_disponible_ha,
    estadoUtilizacion,
    id
  );

  return getSeccionAreas(id);
}

/** Devuelve la distribución detallada en hectáreas de una sección y su área sin clasificar. */
function getSeccionAreas(id) {
  const seccion = getSeccionOrThrow(id);
  const sumaClasificada = roundHa(
    seccion.area_sin_preparar_ha +
      seccion.area_preparada_ha +
      seccion.area_sembrada_ha +
      seccion.area_disponible_ha
  );
  const sinClasificar = roundHa(seccion.area_total_ha - sumaClasificada);

  return {
    seccion_id: seccion.id,
    codigo: seccion.codigo,
    nombre: seccion.nombre,
    estado_utilizacion: seccion.estado_utilizacion,
    area_total_ha: roundHa(seccion.area_total_ha),
    distribucion_ha: {
      sin_preparar: roundHa(seccion.area_sin_preparar_ha),
      preparada: roundHa(seccion.area_preparada_ha),
      sembrada: roundHa(seccion.area_sembrada_ha),
      disponible: roundHa(seccion.area_disponible_ha)
    },
    suma_clasificada_ha: sumaClasificada,
    area_sin_clasificar_ha: sinClasificar
  };
}

/** Consulta la etapa productiva actual de una sección; devuelve en_produccion: false si no tiene siembra. */
function getSeccionEtapaActual(id) {
  const seccion = getSeccionOrThrow(id);
  const db = getDb();

  if (seccion.estado !== 'ACTIVA' || seccion.lote_estado !== 'ACTIVO' || seccion.finca_estado !== 'ACTIVA' || roundHa(seccion.area_sembrada_ha) <= 0) {
    return {
      seccion_id: seccion.id,
      codigo: seccion.codigo,
      en_produccion: false,
      area_sembrada_ha: 0,
      unidades_activas: []
    };
  }

  const unidades = db
    .prepare(
      `SELECT up.id AS unidad_productiva_id,
              up.codigo AS unidad_codigo,
              up.area_sembrada_ha,
              up.fecha_siembra,
              up.observaciones,
              ep.id AS etapa_id,
              ep.nombre AS etapa_nombre,
              ep.descripcion AS etapa_descripcion,
              ep.orden AS etapa_orden
       FROM unidades_productivas up
       INNER JOIN etapas_productivas ep ON ep.id = up.etapa_actual_id
       WHERE up.seccion_id = ? AND up.estado = 'ACTIVA'
       ORDER BY up.id ASC`
    )
    .all(id);

  return {
    seccion_id: seccion.id,
    codigo: seccion.codigo,
    en_produccion: unidades.length > 0 || roundHa(seccion.area_sembrada_ha) > 0,
    area_sembrada_ha: roundHa(seccion.area_sembrada_ha),
    unidades_activas: unidades
  };
}

/** Consulta el historial cronológico consolidado de etapas de las unidades de una sección. */
function getSeccionHistorialEtapas(id) {
  const seccion = getSeccionOrThrow(id);
  const db = getDb();

  const historial = db
    .prepare(
      `SELECT he.id,
              he.unidad_productiva_id,
              up.codigo AS unidad_codigo,
              he.etapa_id,
              ep.nombre AS etapa_nombre,
              ep.orden AS etapa_orden,
              he.fecha_inicio,
              he.fecha_fin,
              he.observaciones,
              he.estado_registro,
              he.registrado_por,
              he.fecha_registro
       FROM historial_etapas he
       INNER JOIN etapas_productivas ep ON ep.id = he.etapa_id
       INNER JOIN unidades_productivas up ON up.id = he.unidad_productiva_id
       WHERE he.seccion_id = ?
       ORDER BY he.fecha_inicio ASC, he.id ASC`
    )
    .all(id);

  return {
    seccion_id: seccion.id,
    codigo: seccion.codigo,
    total_registros: historial.length,
    historial
  };
}

module.exports = {
  listSecciones,
  getSeccionOrThrow,
  createSeccion,
  updateSeccion,
  softDeleteSeccion,
  updateSeccionAreas,
  getSeccionAreas,
  getSeccionEtapaActual,
  getSeccionHistorialEtapas
};
