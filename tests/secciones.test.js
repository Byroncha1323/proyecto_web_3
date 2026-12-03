const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/app');
const { initializeDatabase } = require('../src/db/init');
const { closeDb } = require('../src/db/connection');

let server;
let baseUrl;
let adminToken;
let operadorToken;
let consultaToken;

async function request(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: res.status, body };
}

before(async () => {
  process.env.JWT_SECRET = 'test_secret_pina_agro_secciones';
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

describe('Módulo Secciones y Distribución de Áreas (RF-03 y RF-04)', () => {
  let createdSeccionId;

  it('GET /api/secciones lista secciones activas y soporta filtros', async () => {
    const res = await request('/api/secciones?condicion=sembrada', {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.ok(Array.isArray(res.body.data));
  });

  it('POST /api/secciones rechaza rol CONSULTA (403) y crea sección con OPERADOR (201)', async () => {
    const forbidden = await request('/api/secciones', {
      method: 'POST',
      headers: { Authorization: `Bearer ${consultaToken}` },
      body: JSON.stringify({
        lote_id: 1,
        codigo: 'SEC-TEST-99',
        nombre: 'Sección Prueba',
        area_total_ha: 2.5
      })
    });
    assert.equal(forbidden.status, 403);

    const created = await request('/api/secciones', {
      method: 'POST',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        lote_id: 1,
        codigo: 'SEC-TEST-99',
        nombre: 'Sección Prueba',
        area_total_ha: 2.5
      })
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.ok, true);
    createdSeccionId = created.body.data.id;
  });

  it('POST /api/secciones valida que el lote exista (404) y que no exceda capacidad del lote (400)', async () => {
    const notFound = await request('/api/secciones', {
      method: 'POST',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        lote_id: 99999,
        codigo: 'SEC-NO-LOTE',
        nombre: 'Sin Lote',
        area_total_ha: 1
      })
    });
    assert.equal(notFound.status, 404);

    const exceeded = await request('/api/secciones', {
      method: 'POST',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        lote_id: 1,
        codigo: 'SEC-EXCESO',
        nombre: 'Exceso Capacidad',
        area_total_ha: 99999
      })
    });
    assert.equal(exceeded.status, 400);
  });

  it('PATCH /api/secciones/:id/areas actualiza áreas mutuamente excluyentes y rechaza doble contabilidad', async () => {
    const invalid = await request(`/api/secciones/${createdSeccionId}/areas`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        area_sin_preparar_ha: 1.5,
        area_preparada_ha: 1.5,
        area_sembrada_ha: 0,
        area_disponible_ha: 0
      })
    });
    assert.equal(invalid.status, 400);

    const valid = await request(`/api/secciones/${createdSeccionId}/areas`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        area_sin_preparar_ha: 0.5,
        area_preparada_ha: 1.0,
        area_sembrada_ha: 0.5,
        area_disponible_ha: 0.5
      })
    });
    assert.equal(valid.status, 200);
    assert.equal(valid.body.data.estado_utilizacion, 'MIXTA');
  });

  it('GET /api/secciones/:id/areas y consultas individuales funcionan correctamente', async () => {
    const areas = await request(`/api/secciones/${createdSeccionId}/areas`, {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(areas.status, 200);

    for (const subruta of ['total', 'sin-preparar', 'preparada', 'sembrada', 'disponible']) {
      const sub = await request(`/api/secciones/${createdSeccionId}/areas/${subruta}`, {
        headers: { Authorization: `Bearer ${consultaToken}` }
      });
      assert.equal(sub.status, 200);
    }
  });

  it('GET /api/secciones/:id/etapa-actual e historial-etapas responden correctamente', async () => {
    const etapa = await request('/api/secciones/1/etapa-actual', {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(etapa.status, 200);

    const historial = await request('/api/secciones/1/historial-etapas', {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(historial.status, 200);
  });

  it('DELETE /api/secciones/:id realiza eliminación lógica (INACTIVA) solo con ADMIN', async () => {
    const forbidden = await request(`/api/secciones/${createdSeccionId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${operadorToken}` }
    });
    assert.equal(forbidden.status, 403);

    const deleted = await request(`/api/secciones/${createdSeccionId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.body.data.estado, 'INACTIVA');
  });
});
