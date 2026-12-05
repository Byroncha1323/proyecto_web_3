const express = require('express');
const unidadesService = require('../services/unidades.service');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { asyncHandler, parsePositiveId } = require('../utils/validators');

const router = express.Router();
router.use(authenticate);

// RF-05: Listar unidades productivas sembradas con filtros opcionales (?seccionId=, ?etapaId=, ?estado=)
router.get(
  '/',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const data = unidadesService.listUnidades(req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

// RF-05: Asociar etapa productiva inicial a una sección o unidad productiva sembrada
router.post(
  '/',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const data = unidadesService.createUnidadProductiva(req.body, req.user.id);
    res.status(201).json({ ok: true, message: 'Unidad productiva registrada.', data });
  })
);

// RF-05: Consultar unidad productiva por identificador
router.get(
  '/:id',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = unidadesService.getUnidadOrThrow(id);
    res.json({ ok: true, data });
  })
);

// RF-05: Cambiar etapa productiva en transacción atómica registrando historial
router.patch(
  '/:id/etapa',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = unidadesService.cambiarEtapaUnidad(id, req.body, req.user.id);
    res.json({ ok: true, message: 'Etapa productiva actualizada.', data });
  })
);

// RF-05: Consultar etapa actual de una unidad productiva
router.get(
  '/:id/etapa-actual',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const unidad = unidadesService.getUnidadOrThrow(id);
    res.json({ ok: true, data: unidad });
  })
);

// RF-05: Consultar historial cronológico de etapas de una unidad productiva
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
