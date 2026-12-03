const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { initializeDatabase } = require('../src/db/init');
const { closeDb } = require('../src/db/connection');
const { createApp } = require('../src/app');

describe('API Piña Agro - Módulo Administración de Lotes RF-02 (Sebas Benavides)', () => {
  let server;
  let baseUrl;
  let adminToken;
  let operadorToken;
  let consultaToken;

  before(async () => {
    process.env.JWT_SECRET = 'test_secret_pina_agro_lotes';
    closeDb();
    initializeDatabase({ dbPath: ':memory:', seed: true });
    const app = createApp({
      rateLimitOptions: { windowMs: 60_000, maxRequests: 500, authMaxRequests: 100 }
    });
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    const loginAdmin = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@pinaagro.cr', password: 'Admin123!' })
    });
    adminToken = loginAdmin.body.data.token;

    const loginOperador = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'operador@pinaagro.cr', password: 'Operador123!' })
    });
    operadorToken = loginOperador.body.data.token;

    const loginConsulta = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'consulta@pinaagro.cr', password: 'Consulta123!' })
    });
    consultaToken = loginConsulta.body.data.token;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    closeDb();
  });

  async function request(path, options = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });
    const body = await res.json();
    return { status: res.status, body };
  }

  it('Lista lotes activos y filtra correctamente por ?fincaId= y ?estado=', async () => {
    const allRes = await request('/api/lotes', {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(allRes.status, 200);
    assert.ok(allRes.body.total >= 2);

    const byFinca = await request('/api/lotes?fincaId=1&estado=ACTIVO', {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(byFinca.status, 200);
    assert.equal(byFinca.body.total, 2);
    assert.ok(byFinca.body.data.every((l) => l.finca_id === 1 && l.estado === 'ACTIVO'));
  });

  it('Devuelve 404 al consultar un lote inexistente', async () => {
    const res = await request('/api/lotes/9999', {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, 'LOTE_NOT_FOUND');
  });

  it('Crea un lote válido vía POST /api/fincas/:id/lotes y valida duplicados (409) y exceso de área (400)', async () => {
    const fincaRes = await request('/api/fincas', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        codigo: 'FIN-TEST-LOTE',
        nombre: 'Finca Pruebas Lotes',
        ubicacion: 'San Carlos, Alajuela',
        area_total_ha: 50
      })
    });
    assert.equal(fincaRes.status, 201);
    const fincaId = fincaRes.body.data.id;

    const lote1 = await request(`/api/fincas/${fincaId}/lotes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        codigo: 'LOT-A1',
        nombre: 'Lote Norte',
        area_total_ha: 30
      })
    });
    assert.equal(lote1.status, 201);
    assert.equal(lote1.body.data.codigo, 'LOT-A1');
    assert.equal(lote1.body.data.finca_id, fincaId);

    const dupRes = await request(`/api/fincas/${fincaId}/lotes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        codigo: 'LOT-A1',
        nombre: 'Lote Duplicado',
        area_total_ha: 10
      })
    });
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.body.error.code, 'DUPLICATE_CODE');

    const overAreaRes = await request(`/api/fincas/${fincaId}/lotes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        codigo: 'LOT-A2',
        nombre: 'Lote Excedido',
        area_total_ha: 25
      })
    });
    assert.equal(overAreaRes.status, 400);
    assert.equal(overAreaRes.body.error.code, 'AREA_CAPACITY_EXCEEDED');

    const lote2 = await request(`/api/fincas/${fincaId}/lotes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        codigo: 'LOT-A2',
        nombre: 'Lote Sur',
        area_total_ha: 20
      })
    });
    assert.equal(lote2.status, 201);
    const lote2Id = lote2.body.data.id;

    const badUpdate = await request(`/api/lotes/${lote2Id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({ area_total_ha: 25 })
    });
    assert.equal(badUpdate.status, 400);
    assert.equal(badUpdate.body.error.code, 'AREA_CAPACITY_EXCEEDED');

    const goodUpdate = await request(`/api/lotes/${lote2Id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({ nombre: 'Lote Sur Actualizado', area_total_ha: 18.5 })
    });
    assert.equal(goodUpdate.status, 200);
    assert.equal(goodUpdate.body.data.nombre, 'Lote Sur Actualizado');
    assert.equal(goodUpdate.body.data.area_total_ha, 18.5);

    const forbidDel = await request(`/api/lotes/${lote2Id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${operadorToken}` }
    });
    assert.equal(forbidDel.status, 403);

    const adminDel = await request(`/api/lotes/${lote2Id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(adminDel.status, 200);
    assert.equal(adminDel.body.data.estado, 'INACTIVO');
  });

  it('Rechaza crear un lote si la finca está INACTIVA (400)', async () => {
    const fincaRes = await request('/api/fincas', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        codigo: 'FIN-INACT',
        nombre: 'Finca Inactiva',
        ubicacion: 'Upala',
        area_total_ha: 40,
        estado: 'INACTIVA'
      })
    });
    const inactiveFincaId = fincaRes.body.data.id;

    const loteRes = await request(`/api/fincas/${inactiveFincaId}/lotes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        codigo: 'LOT-01',
        nombre: 'Lote No Permitido',
        area_total_ha: 10
      })
    });
    assert.equal(loteRes.status, 400);
    assert.equal(loteRes.body.error.code, 'FINCA_INACTIVE');
  });

  it('Valida reducción de área vs secciones activas y consulta GET /api/lotes/:id/secciones y /resumen', async () => {
    const seccionesRes = await request('/api/lotes/1/secciones', {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(seccionesRes.status, 200);
    assert.ok(seccionesRes.body.total >= 1);

    const resumenRes = await request('/api/lotes/1/resumen', {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(resumenRes.status, 200);
    assert.ok('distribucion_areas_ha' in resumenRes.body.data);
    assert.ok('sin_preparar' in resumenRes.body.data.distribucion_areas_ha);
    assert.ok('preparada' in resumenRes.body.data.distribucion_areas_ha);
    assert.ok('sembrada' in resumenRes.body.data.distribucion_areas_ha);
    assert.ok('disponible' in resumenRes.body.data.distribucion_areas_ha);

    const conflictRes = await request('/api/lotes/1', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ area_total_ha: 0.5 })
    });
    assert.equal(conflictRes.status, 400);
    assert.equal(conflictRes.body.error.code, 'AREA_CONFLICT');
  });

it('Permite crear lote directo vía POST /api/lotes y consultarlo por GET /api/lotes/:id', async () => {
    const createRes = await request('/api/lotes', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        finca_id: 2,
        codigo: 'LOT-DIR-01',
        nombre: 'Lote Directo Finca 2',
        area_total_ha: 15
      })
    });
    assert.equal(createRes.status, 201);
    const createdId = createRes.body.data.id;

    const getRes = await request(`/api/lotes/${createdId}`, {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(getRes.status, 200);
    assert.equal(getRes.body.data.codigo, 'LOT-DIR-01');
  });

it('Rechaza area_total_ha <= 0 (400) y permite actualización completa con PUT /api/lotes/:id', async () => {
    const invalidArea = await request('/api/lotes', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        finca_id: 2,
        codigo: 'LOT-INV',
        nombre: 'Lote Area Cero',
        area_total_ha: 0
      })
    });
    assert.equal(invalidArea.status, 400);
    assert.equal(invalidArea.body.error.code, 'VALIDATION_ERROR');

    const putRes = await request('/api/lotes/1', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        nombre: 'Lote Norte PUT'
      })
    });
    assert.equal(putRes.status, 200);
    assert.equal(putRes.body.data.nombre, 'Lote Norte PUT');
  });
});