const express = require('express');
const unidadesService = require('../services/unidades.service');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { asyncHandler, parsePositiveId } = require('../utils/validators');

const router = express.Router();
router.use(authenticate);

// RF-05: Unidades Productivas e Historial

// Listar unidades productivas activas con filtros opcionales (?seccionId=, ?etapaId=, ?estado=)
router.get(
  '/',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const data = unidadesService.listUnidades(req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

// Registrar unidad productiva sobre área sembrada y crear historial inicial (ADMIN, OPERADOR)
router.post(
  '/',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const data = unidadesService.createUnidadProductiva(req.body, req.user.id);
    res.status(201).json({ ok: true, message: 'Unidad productiva registrada.', data });
  })
);

// Consultar detalle de una unidad productiva por ID
router.get(
  '/:id',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = unidadesService.getUnidadOrThrow(id);
    res.json({ ok: true, data });
  })
);

// Cambiar etapa productiva de una unidad de forma transaccional (ADMIN, OPERADOR)
router.patch(
  '/:id/etapa',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = unidadesService.cambiarEtapaUnidad(id, req.body, req.user.id);
    res.json({ ok: true, message: 'Etapa productiva actualizada.', data });
  })
);

// Consultar la etapa productiva actual de una unidad productiva
router.get(
  '/:id/etapa-actual',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const unidad = unidadesService.getUnidadOrThrow(id);
    res.json({ ok: true, data: unidad });
  })
);

// Consultar historial cronológico completo de etapas de una unidad productiva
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
