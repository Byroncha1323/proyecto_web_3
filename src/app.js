const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { createRateLimiters } = require('./middlewares/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');

const authRoutes = require('./routes/auth.routes');
const fincasRoutes = require('./routes/fincas.routes');
const lotesRoutes = require('./routes/lotes.routes');
const seccionesRoutes = require('./routes/secciones.routes');
const etapasRoutes = require('./routes/etapas.routes');
const unidadesRoutes = require('./routes/unidades.routes');
const reportesRoutes = require('./routes/reportes.routes');

/**
 * Crea y configura la instancia de Express sin acoplarla al puerto de red.
 * @param {{ rateLimitOptions?: object }} [options]
 */
function createApp(options = {}) {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  const { apiLimiter, authLimiter } = createRateLimiters(options.rateLimitOptions);

  // Endpoint público de salud y verificación rápida
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'API REST Control Agrícola de Piña',
      version: '1.0.0',
      timestamp: new Date().toISOString()
    });
  });

  // Límite estricto en login para mitigar ataques de fuerza bruta
  app.use('/api/auth/login', authLimiter);
  // Límite general de API por usuario autenticado o IP cliente
  app.use('/api', apiLimiter);

  app.use('/api/auth', authRoutes);
  app.use('/api/fincas', fincasRoutes);
  app.use('/api/lotes', lotesRoutes);
  app.use('/api/secciones', seccionesRoutes);
  app.use('/api/etapas-productivas', etapasRoutes);
  app.use('/api/unidades-productivas', unidadesRoutes);
  app.use('/api/reportes', reportesRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
