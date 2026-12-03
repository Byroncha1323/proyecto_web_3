const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { initializeDatabase } = require('../src/db/init');
const { getDb, closeDb } = require('../src/db/connection');
const { createApp } = require('../src/app');

describe('API Piña Agro - RF-05: Etapas Productivas, Unidades Productivas e Historial (Fabricio)', () => {
  let server;
  let baseUrl;
  let adminToken;
  let operadorToken;
  let consultaToken;

  before(async () => {
    process.env.JWT_SECRET = 'test_secret_pina_agro_rf05';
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

    const login = async (email, password) => {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const json = await res.json();
      return json.data.token;
    };

    adminToken = await login('admin@pinaagro.cr', 'Admin123!');
    operadorToken = await login('operador@pinaagro.cr', 'Operador123!');
    consultaToken = await login('consulta@pinaagro.cr', 'Consulta123!');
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

  it('Administra el catálogo de etapas productivas (CRUD, ordenamiento, secciones por etapa y borrado lógico)', async () => {
    // 1. Listar etapas iniciales ordenadas por 'orden ASC'
    const listRes = await request('/api/etapas-productivas', {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.total, 9);
    assert.equal(listRes.body.data[0].orden, 1);

    // 2. Validar control de roles: OPERADOR no puede crear etapas
    const forbiddenRes = await request('/api/etapas-productivas', {
      method: 'POST',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({ nombre: 'Etapa No Autorizada', orden: 10 })
    });
    assert.equal(forbiddenRes.status, 403);

    // 3. ADMIN crea una nueva etapa
    const createRes = await request('/api/etapas-productivas', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        nombre: 'Control Fitosanitario Especial',
        descripcion: 'Monitoreo preventivo previo a cosecha',
        orden: 10,
        duracion_estimada_dias: 12
      })
    });
    assert.equal(createRes.status, 201);
    const createdId = createRes.body.data.id;
    assert.equal(createRes.body.data.nombre, 'Control Fitosanitario Especial');

    // 4. Rechazar nombre duplicado (409)
    const dupRes = await request('/api/etapas-productivas', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ nombre: 'Control Fitosanitario Especial', orden: 11 })
    });
    assert.equal(dupRes.status, 409);

    // 5. Actualizar etapa (PATCH)
    const patchRes = await request(`/api/etapas-productivas/${createdId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ duracion_estimada_dias: 15 })
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.duracion_estimada_dias, 15);

    // 6. Consultar secciones/unidades en etapa 3 (Desarrollo vegetativo)
    const seccionesRes = await request('/api/etapas-productivas/3/secciones', {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(seccionesRes.status, 200);
    assert.equal(seccionesRes.body.data.total_secciones, 1);
    assert.equal(seccionesRes.body.data.secciones[0].seccion_codigo, 'SEC-01');
    assert.ok(seccionesRes.body.data.secciones[0].seccion_area_sembrada_ha > 0);

    // 7. No permitir desactivar etapa en uso (etapa 3 tiene unidad activa)
    const inUseDelete = await request('/api/etapas-productivas/3', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(inUseDelete.status, 409);

    // 8. Borrado lógico de la etapa sin uso
    const deleteRes = await request(`/api/etapas-productivas/${createdId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(deleteRes.status, 200);
    assert.equal(deleteRes.body.data.estado, 'INACTIVA');
  });

  it('Valida area_sembrada_ha > 0, límite de suma de subdivisiones y crea historial inicial en transacción', async () => {
    // 1. Rechazar sección sin área sembrada (SEC-02 tiene area_sembrada_ha = 0 en seed.sql)
    const noSiembraRes = await request('/api/unidades-productivas', {
      method: 'POST',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        seccion_id: 2,
        etapa_actual_id: 2,
        codigo: 'UP-SEC2-FAIL',
        area_sembrada_ha: 2.0,
        fecha_siembra: '2026-11-01'
      })
    });
    assert.equal(noSiembraRes.status, 400);
    assert.equal(noSiembraRes.body.error.code, 'SECCION_SIN_AREA_SEMBRADA');

    // 2. Rechazar cuando supera el área sembrada de la sección (SEC-01 tiene 8 ha y ya están 5 + 3 = 8 ha asignadas)
    const overflowRes = await request('/api/unidades-productivas', {
      method: 'POST',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        seccion_id: 1,
        etapa_actual_id: 2,
        codigo: 'UP-SEC1-C',
        area_sembrada_ha: 0.5,
        fecha_siembra: '2026-11-01'
      })
    });
    assert.equal(overflowRes.status, 400);
    assert.equal(overflowRes.body.error.code, 'AREA_EXCEDIDA');

    // 3. Habilitar área sembrada en SEC-04 (25 ha total -> 10 ha sembradas) para probar múltiples subdivisiones
    const db = getDb();
    db.prepare(
      "UPDATE secciones SET area_sembrada_ha = 10.0, area_disponible_ha = 15.0, estado_utilizacion = 'MIXTA' WHERE id = 4"
    ).run();

    // Primera subdivisión de 6.0 ha
    const up1Res = await request('/api/unidades-productivas', {
      method: 'POST',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        seccion_id: 4,
        etapa_actual_id: 2,
        codigo: 'UP-SEC4-A',
        area_sembrada_ha: 6.0,
        fecha_siembra: '2026-11-05',
        observaciones: 'Subdivisión A de Upala'
      })
    });
    assert.equal(up1Res.status, 201);
    const up1Id = up1Res.body.data.id;
    assert.equal(up1Res.body.data.area_sembrada_ha, 6);

    // Segunda subdivisión de 4.0 ha (completa exactamente las 10.0 ha sembradas)
    const up2Res = await request('/api/unidades-productivas', {
      method: 'POST',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        seccion_id: 4,
        etapa_actual_id: 3,
        codigo: 'UP-SEC4-B',
        area_sembrada_ha: 4.0,
        fecha_siembra: '2026-11-10'
      })
    });
    assert.equal(up2Res.status, 201);

    // Tercera subdivisión falla por exceder las 10 ha sembradas
    const up3Fail = await request('/api/unidades-productivas', {
      method: 'POST',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        seccion_id: 4,
        etapa_actual_id: 2,
        codigo: 'UP-SEC4-C',
        area_sembrada_ha: 0.1,
        fecha_siembra: '2026-11-12'
      })
    });
    assert.equal(up3Fail.status, 400);
    assert.equal(up3Fail.body.error.code, 'AREA_EXCEDIDA');

    // 4. Verificar que la creación insertó el primer registro ACTIVA en historial_etapas
    const histRes = await request(`/api/unidades-productivas/${up1Id}/historial`, {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(histRes.status, 200);
    assert.equal(histRes.body.data.total_registros, 1);
    assert.equal(histRes.body.data.historial[0].estado_registro, 'ACTIVA');
    assert.equal(histRes.body.data.historial[0].fecha_fin, null);
    assert.equal(histRes.body.data.historial[0].registrado_por, 2); // ID de operador@pinaagro.cr
  });

  it('Ejecuta cambio de etapa en transacción cerrando historial previo y registrando nueva etapa activa', async () => {
    // Unidad 1 (UP-SEC1-A) inicia en etapa 3 (Desarrollo vegetativo, inicio 2026-07-01)
    const invalidDateRes = await request('/api/unidades-productivas/1/etapa', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        etapa_id: 4,
        fecha_cambio: '2026-06-01'
      })
    });
    assert.equal(invalidDateRes.status, 400);
    assert.equal(invalidDateRes.body.error.code, 'INVALID_DATE_RANGE');

    // Cambio válido a etapa 4 (Inducción floral)
    const changeRes = await request('/api/unidades-productivas/1/etapa', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${operadorToken}` },
      body: JSON.stringify({
        etapa_id: 4,
        fecha_cambio: '2026-11-20',
        observaciones: 'Aplicación de etileno programada'
      })
    });
    assert.equal(changeRes.status, 200);
    assert.equal(changeRes.body.data.etapa_actual_id, 4);
    assert.equal(changeRes.body.data.etapa_actual.nombre, 'Inducción floral');

    // Consultar etapa actual e historial completo
    const actualRes = await request('/api/unidades-productivas/1/etapa-actual', {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(actualRes.status, 200);
    assert.equal(actualRes.body.data.etapa_actual.id, 4);

    const histRes = await request('/api/unidades-productivas/1/historial', {
      headers: { Authorization: `Bearer ${consultaToken}` }
    });
    assert.equal(histRes.status, 200);
    const registros = histRes.body.data.historial;
    assert.equal(registros.length, 3);

    const anterior = registros[1];
    const vigente = registros[2];

    assert.equal(anterior.etapa_id, 3);
    assert.equal(anterior.estado_registro, 'FINALIZADA');
    assert.equal(anterior.fecha_fin, '2026-11-20');

    assert.equal(vigente.etapa_id, 4);
    assert.equal(vigente.estado_registro, 'ACTIVA');
    assert.equal(vigente.fecha_fin, null);
    assert.equal(vigente.registrado_por, 2);
  });
});
