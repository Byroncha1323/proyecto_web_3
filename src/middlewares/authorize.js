const { ApiError } = require('../utils/ApiError');

/**
 * Middleware de Autorización (403 Forbidden):
 * Diferencia autenticación (quién eres) de autorización (qué permisos tienes).
 * @param {...string} allowedRoles
 */
function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Usuario no autenticado.', 'UNAUTHENTICATED'));
    }

    if (!allowedRoles.includes(req.user.rol)) {
      return next(
        new ApiError(
          403,
          `Acceso denegado. El rol '${req.user.rol}' no tiene permisos para realizar esta operación. Roles requeridos: ${allowedRoles.join(', ')}.`,
          'FORBIDDEN'
        )
      );
    }

    return next();
  };
}

module.exports = { authorize };
