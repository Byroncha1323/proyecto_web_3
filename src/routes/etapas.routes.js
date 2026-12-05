const express = require('express');
const etapasService = require('../services/etapas.service');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { asyncHandler, parsePositiveId } = require('../utils/validators');

const router = express.Router();
router.use(authenticate);

// RF-05: Catálogo de Etapas Productivas

// Listar catálogo de etapas productivas ordenado por secuencia
router.get(
  '/',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const data = etapasService.listEtapas(req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

// Registrar nueva etapa productiva en el catálogo (solo ADMIN)
router.post(
  '/',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const data = etapasService.createEtapa(req.body);
    res.status(201).json({ ok: true, message: 'Etapa productiva registrada.', data });
  })
);

// Consultar detalle de una etapa productiva por ID
router.get(
  '/:id',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = etapasService.getEtapaOrThrow(id);
    res.json({ ok: true, data });
  })
);

// Actualizar etapa productiva completa (PUT, solo ADMIN)
router.put(
  '/:id',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = etapasService.updateEtapa(id, req.body);
    res.json({ ok: true, message: 'Etapa productiva actualizada.', data });
  })
);

// Actualizar etapa productiva parcial (PATCH, solo ADMIN)
router.patch(
  '/:id',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = etapasService.updateEtapa(id, req.body);
    res.json({ ok: true, message: 'Etapa productiva actualizada.', data });
  })
);

// Desactivar etapa productiva si no tiene unidades activas asociadas (solo ADMIN)
router.delete(
  '/:id',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = etapasService.softDeleteEtapa(id);
    res.json({ ok: true, message: 'Etapa productiva desactivada.', data });
  })
);

// Consultar todas las secciones sembradas que se encuentran en una etapa específica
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
