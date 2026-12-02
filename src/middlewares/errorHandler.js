const { ApiError } = require('../utils/ApiError');

/**
 * Manejador para rutas inexistentes (404).
 */
function notFoundHandler(req, res) {
  res.status(404).json({
    ok: false,
    error: {
      code: 'ENDPOINT_NOT_FOUND',
      message: `La ruta ${req.method} ${req.originalUrl} no existe en esta API.`
    }
  });
}

/**
 * Middleware centralizado de manejo de errores.
 */
function errorHandler(err, _req, res, _next) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      ok: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {})
      }
    });
  }

  // Errores de restricciones SQLite (UNIQUE, CHECK, FOREIGN KEY)
  if (err && typeof err.message === 'string' && err.message.includes('SQLITE_CONSTRAINT')) {
    return res.status(409).json({
      ok: false,
      error: {
        code: 'DATABASE_CONSTRAINT',
        message: 'Conflicto de integridad en los datos (código duplicado, referencia inválida o restricción incumplida).',
        details: err.message
      }
    });
  }

  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      ok: false,
      error: {
        code: 'INVALID_JSON',
        message: 'El cuerpo de la solicitud no es un JSON válido.'
      }
    });
  }

  console.error('[ERROR NO CONTROLADO]', err);
  return res.status(500).json({
    ok: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Error interno del servidor.'
    }
  });
}

module.exports = { notFoundHandler, errorHandler };
