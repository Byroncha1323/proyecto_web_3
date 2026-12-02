const express = require('express');
const seccionesService = require('../services/secciones.service');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { asyncHandler, parsePositiveId } = require('../utils/validators');

const router = express.Router();
router.use(authenticate);

/**
 * MÓDULO ASIGNADO A: Dar Cambronero (RF-03 y RF-04)
 * Endpoints esperados:
 * - POST   /api/secciones
 * - GET    /api/secciones  (?loteId=, ?condicion=sembrada|preparada|sin_preparar|disponible)
 * - GET    /api/secciones/:id
 * - PUT    /api/secciones/:id  y  PATCH /api/secciones/:id
 * - DELETE /api/secciones/:id
 * - PATCH  /api/secciones/:id/areas
 * - GET    /api/secciones/:id/areas
 * - GET    /api/secciones/:id/areas/total | sin-preparar | preparada | sembrada | disponible
 * - GET    /api/secciones/:id/etapa-actual
 * - GET    /api/secciones/:id/historial-etapas
 */

router.get(
  '/',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const data = seccionesService.listSecciones(req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

router.post(
  '/',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const data = seccionesService.createSeccion(req.body);
    res.status(201).json({ ok: true, message: 'Sección registrada correctamente.', data });
  })
);

router.get(
  '/:id',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = seccionesService.getSeccionOrThrow(id);
    res.json({ ok: true, data });
  })
);

router.put(
  '/:id',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = seccionesService.updateSeccion(id, req.body);
    res.json({ ok: true, message: 'Sección actualizada correctamente.', data });
  })
);

router.patch(
  '/:id',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = seccionesService.updateSeccion(id, req.body);
    res.json({ ok: true, message: 'Sección actualizada correctamente.', data });
  })
);

router.delete(
  '/:id',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = seccionesService.softDeleteSeccion(id);
    res.json({ ok: true, message: 'Sección desactivada lógicamente.', data });
  })
);

router.patch(
  '/:id/areas',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = seccionesService.updateSeccionAreas(id, req.body);
    res.json({ ok: true, message: 'Distribución de áreas actualizada correctamente.', data });
  })
);

router.get(
  '/:id/areas',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = seccionesService.getSeccionAreas(id);
    res.json({ ok: true, data });
  })
);

router.get(
  '/:id/etapa-actual',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = seccionesService.getSeccionEtapaActual(id);
    res.json({ ok: true, data });
  })
);

router.get(
  '/:id/historial-etapas',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = seccionesService.getSeccionHistorialEtapas(id);
    res.json({ ok: true, data });
  })
);

module.exports = router;
