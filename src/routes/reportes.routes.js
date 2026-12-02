const express = require('express');
const reportesService = require('../services/reportes.service');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { asyncHandler } = require('../utils/validators');

const router = express.Router();
router.use(authenticate);
router.use(authorize('ADMIN', 'OPERADOR', 'CONSULTA'));

/**
 * MÓDULO ASIGNADO A: Sebas Benavides (RF-06: Reportes y Consultas Consolidadas)
 */

router.get(
  '/resumen-general',
  asyncHandler((_req, res) => {
    const data = reportesService.getResumenGeneralAreas();
    res.json({ ok: true, data });
  })
);

router.get(
  '/areas-por-finca',
  asyncHandler((_req, res) => {
    const data = reportesService.getAreasPorFinca();
    res.json({ ok: true, data });
  })
);

router.get(
  '/areas-por-lote',
  asyncHandler((req, res) => {
    const data = reportesService.getAreasPorLote(req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

router.get(
  '/areas-por-seccion',
  asyncHandler((req, res) => {
    const data = reportesService.getAreasPorSeccion(req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

router.get(
  '/produccion-por-etapa',
  asyncHandler((_req, res) => {
    const data = reportesService.getProduccionPorEtapa();
    res.json({ ok: true, data });
  })
);

module.exports = router;
