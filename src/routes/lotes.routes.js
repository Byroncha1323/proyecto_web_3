const express = require('express');
const lotesService = require('../services/lotes.service');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { asyncHandler, parsePositiveId } = require('../utils/validators');

const router = express.Router();
router.use(authenticate);

/**
 * MÓDULO ASIGNADO A: Sebas Benavides (RF-02)
 * Endpoints esperados:
 * - GET    /api/lotes
 * - POST   /api/lotes  (y POST /api/fincas/:id/lotes ya montado en fincas.routes.js)
 * - GET    /api/lotes/:id
 * - PUT    /api/lotes/:id  y  PATCH /api/lotes/:id
 * - DELETE /api/lotes/:id
 * - GET    /api/lotes/:id/secciones
 * - GET    /api/lotes/:id/resumen  (y /areas)
 */

router.get(
  '/',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const data = lotesService.listLotes(req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

router.post(
  '/',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const data = lotesService.createLote(req.body);
    res.status(201).json({ ok: true, message: 'Lote registrado correctamente.', data });
  })
);

router.get(
  '/:id',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = lotesService.getLoteOrThrow(id);
    res.json({ ok: true, data });
  })
);

router.put(
  '/:id',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = lotesService.updateLote(id, req.body);
    res.json({ ok: true, message: 'Lote actualizado correctamente.', data });
  })
);

router.patch(
  '/:id',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = lotesService.updateLote(id, req.body);
    res.json({ ok: true, message: 'Lote actualizado correctamente.', data });
  })
);

router.delete(
  '/:id',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = lotesService.softDeleteLote(id);
    res.json({ ok: true, message: 'Lote desactivado lógicamente.', data });
  })
);

router.get(
  '/:id/secciones',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = lotesService.getLoteSecciones(id, req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

router.get(
  '/:id/resumen',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = lotesService.getLoteResumen(id);
    res.json({ ok: true, data });
  })
);

module.exports = router;
