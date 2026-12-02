const jwt = require('jsonwebtoken');
const { getDb } = require('../db/connection');
const { ApiError } = require('../utils/ApiError');

/**
 * Middleware de Autenticación (401 Unauthorized):
 * Verifica la presencia y validez del token JWT Bearer.
 */
function authenticate(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(
      new ApiError(
        401,
        'Acceso no autenticado. Debe proporcionar un token Bearer válido en el encabezado Authorization.',
        'UNAUTHENTICATED'
      )
    );
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new ApiError(401, 'El token de autenticación está vacío.', 'UNAUTHENTICATED'));
  }

  try {
    const secret = process.env.JWT_SECRET || 'clave_desarrollo_web3_pina_agro_2026_segura';
    const payload = jwt.verify(token, secret);

    const db = getDb();
    const user = db
      .prepare('SELECT id, nombre, email, rol, activo FROM usuarios WHERE id = ?')
      .get(payload.sub);

    if (!user || user.activo !== 1) {
      return next(new ApiError(401, 'Usuario inactivo o inexistente.', 'UNAUTHENTICATED'));
    }

    req.user = user;
    return next();
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError'
        ? 'El token de autenticación ha expirado. Inicie sesión nuevamente.'
        : 'Token de autenticación inválido.';
    return next(new ApiError(401, message, 'INVALID_TOKEN'));
  }
}

module.exports = { authenticate };
