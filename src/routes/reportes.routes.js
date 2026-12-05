const express = require('express');
const reportesService = require('../services/reportes.service');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { asyncHandler } = require('../utils/validators');

const router = express.Router();
router.use(authenticate);
router.use(authorize('ADMIN', 'OPERADOR', 'CONSULTA'));

// RF-06: Totales globales de hectáreas preparadas, sembradas, sin preparar y disponibles
router.get(
  '/resumen-general',
  asyncHandler((_req, res) => {
    const data = reportesService.getResumenGeneralAreas();
    res.json({ ok: true, data });
  })
);

// RF-06: Consolidado de áreas por finca activa y totales generales
router.get(
  '/areas-por-finca',
  asyncHandler((_req, res) => {
    const data = reportesService.getAreasPorFinca();
    res.json({ ok: true, data });
  })
);

// RF-06: Distribución consolidada de áreas por lote activo (?fincaId= opcional)
router.get(
  '/areas-por-lote',
  asyncHandler((req, res) => {
    const data = reportesService.getAreasPorLote(req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

// RF-06: Distribución de áreas por sección activa (?fincaId= y ?loteId= opcionales)
router.get(
  '/areas-por-seccion',
  asyncHandler((req, res) => {
    const data = reportesService.getAreasPorSeccion(req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

// RF-06: Cantidad de secciones distintas y área sembrada distribuida por etapa productiva
router.get(
  '/produccion-por-etapa',
  asyncHandler((_req, res) => {
    const data = reportesService.getProduccionPorEtapa();
    res.json({ ok: true, data });
  })
);

module.exports = router;
