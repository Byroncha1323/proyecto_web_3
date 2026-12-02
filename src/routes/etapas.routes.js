const express = require('express');
const etapasService = require('../services/etapas.service');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { asyncHandler, parsePositiveId } = require('../utils/validators');

const router = express.Router();
router.use(authenticate);

/**
 * MÓDULO ASIGNADO A: Fabricio Vega (RF-05: Catálogo de Etapas Productivas)
 */

router.get(
  '/',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const data = etapasService.listEtapas(req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

router.post(
  '/',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const data = etapasService.createEtapa(req.body);
    res.status(201).json({ ok: true, message: 'Etapa productiva registrada.', data });
  })
);

router.get(
  '/:id',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = etapasService.getEtapaOrThrow(id);
    res.json({ ok: true, data });
  })
);

router.put(
  '/:id',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = etapasService.updateEtapa(id, req.body);
    res.json({ ok: true, message: 'Etapa productiva actualizada.', data });
  })
);

router.patch(
  '/:id',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = etapasService.updateEtapa(id, req.body);
    res.json({ ok: true, message: 'Etapa productiva actualizada.', data });
  })
);

router.delete(
  '/:id',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = etapasService.softDeleteEtapa(id);
    res.json({ ok: true, message: 'Etapa productiva desactivada.', data });
  })
);

router.get(
  '/:id/secciones',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = etapasService.getSeccionesByEtapa(id);
    res.json({ ok: true, data });
  })
);

module.exports = router;
