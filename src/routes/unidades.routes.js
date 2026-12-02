const express = require('express');
const unidadesService = require('../services/unidades.service');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { asyncHandler, parsePositiveId } = require('../utils/validators');

const router = express.Router();
router.use(authenticate);

/**
 * MÓDULO ASIGNADO A: Fabricio Vega (RF-05: Unidades Productivas e Historial)
 */

router.get(
  '/',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const data = unidadesService.listUnidades(req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

router.post(
  '/',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const data = unidadesService.createUnidadProductiva(req.body, req.user.id);
    res.status(201).json({ ok: true, message: 'Unidad productiva registrada.', data });
  })
);

router.get(
  '/:id',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = unidadesService.getUnidadOrThrow(id);
    res.json({ ok: true, data });
  })
);

router.patch(
  '/:id/etapa',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = unidadesService.cambiarEtapaUnidad(id, req.body, req.user.id);
    res.json({ ok: true, message: 'Etapa productiva actualizada.', data });
  })
);

router.get(
  '/:id/etapa-actual',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const unidad = unidadesService.getUnidadOrThrow(id);
    res.json({ ok: true, data: unidad });
  })
);

router.get(
  '/:id/historial',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = unidadesService.getHistorialUnidad(id);
    res.json({ ok: true, data });
  })
);

module.exports = router;
