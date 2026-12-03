const { ApiError } = require('../utils/ApiError');

/**
 * Envuelve controladores síncronos o asíncronos para delegar errores al errorHandler.
 * @param {Function} handler
 */
function asyncHandler(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

/**
 * Parsea y valida un identificador entero positivo de parámetros de ruta.
 * @param {string} rawId
 * @param {string} [fieldName]
 * @returns {number}
 */
function parsePositiveId(rawId, fieldName = 'id') {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new ApiError(400, `El parámetro '${fieldName}' debe ser un entero positivo.`, 'INVALID_ID');
  }
  return parsed;
}

/**
 * Valida que una cadena no sea vacía y devuelve su valor limpio.
 * @param {unknown} value
 * @param {string} fieldName
 * @returns {string}
 */
function requireNonEmptyString(value, fieldName) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ApiError(400, `El campo '${fieldName}' es obligatorio y debe ser texto no vacío.`, 'VALIDATION_ERROR');
  }
  return value.trim();
}

/**
 * Valida que un número sea finito y cumpla mínimo (> 0 o >= 0).
 * @param {unknown} value
 * @param {string} fieldName
 * @param {{ allowZero?: boolean }} [options]
 * @returns {number}
 */
function requireValidArea(value, fieldName, options = {}) {
  const { allowZero = false } = options;
  const num = Number(value);
  if (!['number', 'string'].includes(typeof value) || String(value).trim() === '' || !Number.isFinite(num)) {
    throw new ApiError(400, `El campo '${fieldName}' debe ser un número válido.`, 'VALIDATION_ERROR');
  }
  if (allowZero ? num < 0 : Number(num.toFixed(4)) <= 0) {
    const rule = allowZero ? 'mayor o igual a 0' : 'mayor que 0';
    throw new ApiError(400, `El campo '${fieldName}' debe ser ${rule}.`, 'VALIDATION_ERROR');
  }
  return Number(num.toFixed(4));
}

/**
 * Redondea hectáreas a 4 decimales para evitar errores de punto flotante.
 * @param {number} value
 * @returns {number}
 */
function roundHa(value) {
  return Number(Number(value).toFixed(4));
}

module.exports = {
  asyncHandler,
  parsePositiveId,
  requireNonEmptyString,
  requireValidArea,
  roundHa
};
