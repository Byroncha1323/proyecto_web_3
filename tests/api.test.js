const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { initializeDatabase } = require('../src/db/init');
const { closeDb } = require('../src/db/connection');
const { createApp } = require('../src/app');

describe('API Piña Agro - Parte Base, Seguridad y Módulo Fincas (Byron)', () => {
  let server;
  let baseUrl;
  let adminToken;
  let operadorToken;
  let consultaToken;

  before(async () => {
    process.env.JWT_SECRET = 'test_secret_pina_agro';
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
    return { status: res.status, headers: res.headers, body };
  }

  it('GET /api/health responde 200 OK sin autenticación', async () => {
    const res = await request('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
  });

  it('Rechaza acceso sin token o con token inválido con 401 UNAUTHENTICATED', async () => {
    const noToken = await request('/api/fincas');
    assert.equal(noToken.status, 401);
    assert.equal(noToken.body.error.code, 'UNAUTHENTICATED');

    const badToken = await request('/api/fincas', {
      headers: { Authorization: 'Bearer token_falso_123' }
    });
    assert.equal(badToken.status, 401);
    assert.equal(badToken.body.error.code, 'INVALID_TOKEN');
  });

  it('Autentica los 3 roles (ADMIN, OPERADOR, CONSULTA) y rechaza credenciales erróneas', async () => {
    const badLogin = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@pinaagro.cr', password: 'incorrecta' })
    });
    assert.equal(badLogin.status, 401);

    const adminLogin = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@pinaagro.cr', password: 'Admin123!' })
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.body.data.token;
    assert.ok(adminToken);

    const operadorLogin = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'operador@pinaagro.cr', password: 'Operador123!' })
    });
    assert.equal(operadorLogin.status, 200);
    operadorToken = operadorLogin.body.data.token;

    const consultaLogin = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'consulta@pinaagro.cr', password: 'Consulta123!' })
    });
    assert.equal(consultaLogin.status, 200);
    consultaToken = consultaLogin.body.data.token;

    const me = await request('/api/auth/me', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(me.status, 200);
    assert.equal(me.body.data.rol, 'ADMIN');
  });

  it('Diferencia autenticación (401) de autorización por roles (403)', async () => {
    const consultaRead = await request('/api/fincas', {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(consultaRead.status, 200);

    const consultaWrite = await request('/api/fincas', {
      method: 'POST',
      headers: { Authorization: `Bearer ${consultaToken}` },
      body: JSON.stringify({
        codigo: 'FIN-900',
        nombre: 'Finca Denegada',
        ubicacion: 'San Carlos',
        area_total_ha: 15
      })
    });
    assert.equal(consultaWrite.status, 403);
    assert.equal(consultaWrite.body.error.code, 'FORBIDDEN');

    const operadorDelete = await request('/api/fincas/1', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${operadorToken}` }
    });
    assert.equal(operadorDelete.status, 403);
    assert.equal(operadorDelete.body.error.code, 'FORBIDDEN');
  });

  it('RF-01: Administra fincas (crear, consultar, actualizar, validar área, lotes, resumen y borrado lógico)', async () => {
    // 1. Listar fincas iniciales
    const listRes = await request('/api/fincas', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.total, 2);

    // 2. Crear nueva finca
    const createRes = await request('/api/fincas', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        codigo: 'FIN-003',
        nombre: 'Finca Sarapiquí',
        ubicacion: 'Puerto Viejo, Sarapiquí',
        area_total_ha: 50
      })
    });
    assert.equal(createRes.status, 201);
    const createdId = createRes.body.data.id;
    assert.equal(createRes.body.data.codigo, 'FIN-003');

    // 3. Rechazar código duplicado
    const dupRes = await request('/api/fincas', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        codigo: 'FIN-003',
        nombre: 'Duplicada',
        ubicacion: 'Heredia',
        area_total_ha: 10
      })
    });
    assert.equal(dupRes.status, 409);

    // 4. Validar que no se pueda reducir área por debajo de los lotes activos (finca 1 tiene 75 ha en lotes)
    const conflictRes = await request('/api/fincas/1', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ area_total_ha: 50 })
    });
    assert.equal(conflictRes.status, 400);
    assert.equal(conflictRes.body.error.code, 'AREA_CONFLICT');

    // 5. Consultar lotes y resumen de finca 1
    const lotesRes = await request('/api/fincas/1/lotes', {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(lotesRes.status, 200);
    assert.equal(lotesRes.body.total, 2);

    const resumenRes = await request('/api/fincas/1/resumen', {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(resumenRes.status, 200);
    assert.equal(resumenRes.body.data.distribucion_areas_ha.sembrada, 18);
    assert.equal(resumenRes.body.data.distribucion_areas_ha.preparada, 9);

    // 6. Eliminación lógica de la finca recién creada
    const deleteRes = await request(`/api/fincas/${createdId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(deleteRes.status, 200);
    assert.equal(deleteRes.body.data.estado, 'INACTIVA');

    const activeAfterDelete = await request('/api/fincas', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(activeAfterDelete.body.total, 2);

    const withInactive = await request('/api/fincas?incluirInactivas=true', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(withInactive.body.total, 3);
  });

  it('Los módulos pendientes de los compañeros devuelven 501 NOT_IMPLEMENTED sin romper el servidor', async () => {
    const endpoints = [
      '/api/lotes',
      '/api/secciones',
      '/api/etapas-productivas',
      '/api/unidades-productivas',
      '/api/reportes/areas-por-finca'
    ];
    for (const ep of endpoints) {
      const res = await request(ep, {
        headers: { Authorization: `Bearer ${adminToken}` }
      });
      assert.equal(res.status, 501, `Se esperaba 501 en ${ep}`);
      assert.equal(res.body.error.code, 'NOT_IMPLEMENTED');
    }
  });

  it('Aplica API Rate Limiting por usuario/cliente devolviendo 429 al superar el límite', async () => {
    const limitedApp = createApp({
      rateLimitOptions: { windowMs: 60_000, maxRequests: 2, authMaxRequests: 10 }
    });

    const limitedServer = await new Promise((resolve) => {
      const s = limitedApp.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const port = limitedServer.address().port;
      const headers = { Authorization: `Bearer ${consultaToken}` };

      const r1 = await fetch(`http://127.0.0.1:${port}/api/fincas`, { headers });
      const r2 = await fetch(`http://127.0.0.1:${port}/api/fincas`, { headers });
      const r3 = await fetch(`http://127.0.0.1:${port}/api/fincas`, { headers });

      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      assert.equal(r3.status, 429);
      const body3 = await r3.json();
      assert.equal(body3.error.code, 'RATE_LIMIT_EXCEEDED');
    } finally {
      await new Promise((resolve) => limitedServer.close(resolve));
    }
  });
});
