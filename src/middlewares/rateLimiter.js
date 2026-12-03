const jwt = require('jsonwebtoken');
const rl = require('express-rate-limit');
const rateLimit = rl.rateLimit || rl;
const ipKeyGenerator = typeof rl.ipKeyGenerator === 'function' ? rl.ipKeyGenerator : (ip) => String(ip || '127.0.0.1').replace(/^::ffff:/, '');

/**
 * Extrae una clave Ãºnica por usuario autenticado (si hay JWT vÃ¡lido) o por IP del cliente.
 * Esto cumple el requerimiento de limitar solicitudes por usuario o cliente.
 * @param {import('express').Request} req
 * @returns {string}
 */
function resolveRateLimitKey(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const token = authHeader.slice(7).trim();
      const secret = process.env.JWT_SECRET || 'clave_desarrollo_web3_pina_agro_2026_segura';
      const decoded = jwt.verify(token, secret);
      if (decoded && decoded.sub) {
        return `user:${decoded.sub}`;
      }
    } catch {
      // Si el token es invÃ¡lido, aplicamos el lÃ­mite por IP del cliente
    }
  }
  return `ip:${ipKeyGenerator(req.ip || req.socket?.remoteAddress || '127.0.0.1')}`;
}

/**
 * Crea limitadores configurables vÃ­a variables de entorno o parÃ¡metros (para pruebas).
 */
function createRateLimiters(options = {}) {
  const windowMs = Number(options.windowMs ?? process.env.RATE_LIMIT_WINDOW_MS ?? 60_000);
  const maxRequests = Number(options.maxRequests ?? process.env.RATE_LIMIT_MAX_REQUESTS ?? 100);
  const authMaxRequests = Number(options.authMaxRequests ?? process.env.AUTH_RATE_LIMIT_MAX_REQUESTS ?? 20);

  const apiLimiter = rateLimit({
    windowMs,
    limit: maxRequests,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: resolveRateLimitKey,
    handler: (_req, res) => {
      res.status(429).json({
        ok: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'LÃ­mite de solicitudes excedido. Intente nuevamente mÃ¡s tarde.'
        }
      });
    }
  });

  const authLimiter = rateLimit({
    windowMs,
    limit: authMaxRequests,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => `auth:${ipKeyGenerator(req.ip || req.socket?.remoteAddress || '127.0.0.1')}`,
    handler: (_req, res) => {
      res.status(429).json({
        ok: false,
        error: {
          code: 'AUTH_RATE_LIMIT_EXCEEDED',
          message: 'Demasiados intentos de autenticaciÃ³n. Espere antes de volver a intentarlo.'
        }
      });
    }
  });

  return { apiLimiter, authLimiter };
}

module.exports = { createRateLimiters, resolveRateLimitKey };
