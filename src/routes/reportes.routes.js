const express = require('express');
const reportesService = require('../services/reportes.service');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { asyncHandler } = require('../utils/validators');

const router = express.Router();
router.use(authenticate);
router.use(authorize('ADMIN', 'OPERADOR', 'CONSULTA'));

// RF-06: Reportes y Consultas Consolidadas

// Totales globales consolidados de hectáreas por condición productiva
router.get(
  '/resumen-general',
  asyncHandler((_req, res) => {
    const data = reportesService.getResumenGeneralAreas();
    res.json({ ok: true, data });
  })
);

// Distribución consolidada de áreas agrupada por finca activa
router.get(
  '/areas-por-finca',
  asyncHandler((_req, res) => {
    const data = reportesService.getAreasPorFinca();
    res.json({ ok: true, data });
  })
);

// Distribución de áreas por lote activo (filtro opcional ?fincaId=)
router.get(
  '/areas-por-lote',
  asyncHandler((req, res) => {
    const data = reportesService.getAreasPorLote(req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

// Distribución de áreas por sección activa (filtros opcionales ?fincaId= y ?loteId=)
router.get(
  '/areas-por-seccion',
  asyncHandler((req, res) => {
    const data = reportesService.getAreasPorSeccion(req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

// Consolidado de secciones y hectáreas sembradas agrupadas por etapa productiva
router.get(
  '/produccion-por-etapa',
  asyncHandler((_req, res) => {
    const data = reportesService.getProduccionPorEtapa();
    res.json({ ok: true, data });
  })
);

module.exports = router;
