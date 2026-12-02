const express = require('express');
const fincasService = require('../services/fincas.service');
const lotesService = require('../services/lotes.service');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { asyncHandler, parsePositiveId } = require('../utils/validators');

const router = express.Router();

router.use(authenticate);

// RF-01: Consultar todas las fincas
router.get(
  '/',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const fincas = fincasService.listFincas(req.query);
    res.json({ ok: true, total: fincas.length, data: fincas });
  })
);

// RF-01: Registrar una finca (solo ADMIN)
router.post(
  '/',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const finca = fincasService.createFinca(req.body);
    res.status(201).json({ ok: true, message: 'Finca registrada correctamente.', data: finca });
  })
);

// RF-01: Consultar una finca por identificador
router.get(
  '/:id',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const finca = fincasService.getFincaOrThrow(id);
    res.json({ ok: true, data: finca });
  })
);

// RF-01: Actualizar información de una finca (solo ADMIN)
router.put(
  '/:id',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const finca = fincasService.updateFinca(id, req.body);
    res.json({ ok: true, message: 'Finca actualizada correctamente.', data: finca });
  })
);

router.patch(
  '/:id',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const finca = fincasService.updateFinca(id, req.body);
    res.json({ ok: true, message: 'Finca actualizada correctamente.', data: finca });
  })
);

// RF-01: Eliminar lógicamente una finca (solo ADMIN)
router.delete(
  '/:id',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const finca = fincasService.softDeleteFinca(id);
    res.json({ ok: true, message: 'Finca desactivada lógicamente.', data: finca });
  })
);

// RF-01: Consultar los lotes asociados a una finca
router.get(
  '/:id/lotes',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const lotes = fincasService.getFincaLotes(id, req.query);
    res.json({ ok: true, total: lotes.length, data: lotes });
  })
);

// RF-02 / Endpoint esperado: POST /api/fincas/:id/lotes
router.post(
  '/:id/lotes',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const fincaId = parsePositiveId(req.params.id);
    const lote = lotesService.createLote({ ...req.body, finca_id: fincaId });
    res.status(201).json({ ok: true, message: 'Lote registrado correctamente.', data: lote });
  })
);

// RF-04 / RF-06 / Endpoint esperado: GET /api/fincas/:id/resumen
router.get(
  '/:id/resumen',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const resumen = fincasService.getFincaResumen(id);
    res.json({ ok: true, data: resumen });
  })
);

module.exports = router;
