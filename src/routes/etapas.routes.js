const express = require('express');
const etapasService = require('../services/etapas.service');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { asyncHandler, parsePositiveId } = require('../utils/validators');

const router = express.Router();
router.use(authenticate);

// RF-05: Consultar catálogo de etapas productivas ordenadas por secuencia
router.get(
  '/',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const data = etapasService.listEtapas(req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

// RF-05: Registrar nueva etapa productiva en el catálogo (solo ADMIN)
router.post(
  '/',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const data = etapasService.createEtapa(req.body);
    res.status(201).json({ ok: true, message: 'Etapa productiva registrada.', data });
  })
);

// RF-05: Consultar etapa productiva por identificador
router.get(
  '/:id',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = etapasService.getEtapaOrThrow(id);
    res.json({ ok: true, data });
  })
);

// RF-05: Actualizar etapa productiva del catálogo (PUT / PATCH, solo ADMIN)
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

// RF-05: Desactivar lógicamente etapa productiva si no está en uso (solo ADMIN)
router.delete(
  '/:id',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = etapasService.softDeleteEtapa(id);
    res.json({ ok: true, message: 'Etapa productiva desactivada.', data });
  })
);

// RF-05: Consultar todas las secciones sembradas que están en una etapa determinada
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
