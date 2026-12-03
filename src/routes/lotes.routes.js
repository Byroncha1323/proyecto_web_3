const express = require('express');
const lotesService = require('../services/lotes.service');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { asyncHandler, parsePositiveId } = require('../utils/validators');

const router = express.Router();
router.use(authenticate);

// RF-02: Listar lotes con filtros opcionales (?fincaId= y ?estado=)
router.get(
  '/',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const data = lotesService.listLotes(req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

// RF-02: Crear lote (también disponible vía POST /api/fincas/:id/lotes)
router.post(
  '/',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const data = lotesService.createLote(req.body);
    res.status(201).json({ ok: true, message: 'Lote registrado correctamente.', data });
  })
);

// RF-02: Consultar un lote por ID
router.get(
  '/:id',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = lotesService.getLoteOrThrow(id);
    res.json({ ok: true, data });
  })
);

// RF-02: Actualizar lote completo (PUT)
router.put(
  '/:id',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = lotesService.updateLote(id, req.body);
    res.json({ ok: true, message: 'Lote actualizado correctamente.', data });
  })
);

// RF-02: Actualizar lote parcial (PATCH)
router.patch(
  '/:id',
  authorize('ADMIN', 'OPERADOR'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = lotesService.updateLote(id, req.body);
    res.json({ ok: true, message: 'Lote actualizado correctamente.', data });
  })
);

// RF-02: Eliminación lógica de lote (solo ADMIN)
router.delete(
  '/:id',
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = lotesService.softDeleteLote(id);
    res.json({ ok: true, message: 'Lote desactivado lógicamente.', data });
  })
);

// RF-02: Consultar secciones activas asociadas al lote
router.get(
  '/:id/secciones',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = lotesService.getLoteSecciones(id, req.query);
    res.json({ ok: true, total: data.length, data });
  })
);

// RF-02: Resumen de áreas del lote (/resumen y /areas)
router.get(
  ['/:id/resumen', '/:id/areas'],
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = lotesService.getLoteResumen(id);
    res.json({ ok: true, data });
  })
);

module.exports = router;