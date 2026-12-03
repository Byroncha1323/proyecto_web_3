const express = require('express');
const seccionesService = require('../services/secciones.service');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { asyncHandler, parsePositiveId } = require('../utils/validators');

const router = express.Router();
router.use(authenticate);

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

router.get(
  '/:id/areas',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const data = seccionesService.getSeccionAreas(id);
    res.json({ ok: true, data });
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
  '/:id/areas/total',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const areas = seccionesService.getSeccionAreas(id);
    res.json({
      ok: true,
      data: {
        seccion_id: areas.seccion_id,
        codigo: areas.codigo,
        tipo: 'total',
        area_total_ha: areas.area_total_ha
      }
    });
  })
);

router.get(
  '/:id/areas/sin-preparar',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const areas = seccionesService.getSeccionAreas(id);
    res.json({
      ok: true,
      data: {
        seccion_id: areas.seccion_id,
        codigo: areas.codigo,
        tipo: 'sin_preparar',
        area_sin_preparar_ha: areas.distribucion_ha.sin_preparar
      }
    });
  })
);

router.get(
  '/:id/areas/preparada',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const areas = seccionesService.getSeccionAreas(id);
    res.json({
      ok: true,
      data: {
        seccion_id: areas.seccion_id,
        codigo: areas.codigo,
        tipo: 'preparada',
        area_preparada_ha: areas.distribucion_ha.preparada
      }
    });
  })
);

router.get(
  '/:id/areas/sembrada',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const areas = seccionesService.getSeccionAreas(id);
    res.json({
      ok: true,
      data: {
        seccion_id: areas.seccion_id,
        codigo: areas.codigo,
        tipo: 'sembrada',
        area_sembrada_ha: areas.distribucion_ha.sembrada
      }
    });
  })
);

router.get(
  '/:id/areas/disponible',
  authorize('ADMIN', 'OPERADOR', 'CONSULTA'),
  asyncHandler((req, res) => {
    const id = parsePositiveId(req.params.id);
    const areas = seccionesService.getSeccionAreas(id);
    res.json({
      ok: true,
      data: {
        seccion_id: areas.seccion_id,
        codigo: areas.codigo,
        tipo: 'disponible',
        area_disponible_ha: areas.distribucion_ha.disponible
      }
    });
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
