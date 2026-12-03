const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { initializeDatabase } = require('../src/db/init');
const { getDb, closeDb } = require('../src/db/connection');
const { createApp } = require('../src/app');

describe('RF-06: reportes consolidados y coherencia productiva', () => {
  let server, baseUrl, token;
  before(async () => {
    process.env.JWT_SECRET = 'reportes_test_secret';
    initializeDatabase({ dbPath: ':memory:' });
    server = createApp().listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@pinaagro.cr', password: 'Admin123!' })
    });
    token = (await login.json()).data.token;
  });
  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    closeDb();
  });
  async function request(path, method = 'GET', body) {
    const res = await fetch(`${baseUrl}/api${path}`, {
      method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    return { status: res.status, ...(await res.json()) };
  }
  it('consolida hectáreas exactas sin multiplicar superficies por las unidades', async () => {
    const res = await request('/reportes/resumen-general');
    assert.equal(res.status, 200);
    assert.deepEqual(res.data, { cantidad_secciones: 4, area_total_ha: 72,
      area_sin_preparar_ha: 7, area_preparada_ha: 9, area_sembrada_ha: 18, area_disponible_ha: 38 });
    const fincas = (await request('/reportes/areas-por-finca')).data;
    assert.equal(fincas.fincas[0].cantidad_lotes, 2);
    assert.equal(fincas.fincas[0].area_sembrada_ha, 18);
    assert.deepEqual(fincas.totales, res.data);
  });
  it('filtra lotes y secciones y valida identificadores', async () => {
    assert.equal((await request('/reportes/areas-por-lote?fincaId=1')).data.length, 2);
    assert.equal((await request('/reportes/areas-por-seccion?fincaId=1&loteId=1')).data.length, 2);
    assert.equal((await request('/reportes/areas-por-seccion?fincaId=999')).data.length, 0);
    assert.equal((await request('/reportes/areas-por-lote?fincaId=abc')).status, 400);
    assert.equal((await request('/reportes/areas-por-seccion?loteId=-1')).status, 400);
  });
  it('cuenta secciones distintas por etapa y conserva el área de cada subdivisión', async () => {
    const db = getDb();
    db.prepare('UPDATE unidades_productivas SET etapa_actual_id = 3 WHERE id = 2').run();
    try {
      const etapas = (await request('/reportes/produccion-por-etapa')).data;
      const vegetativo = etapas.find((e) => e.etapa_id === 3);
      assert.equal(vegetativo.cantidad_secciones, 1);
      assert.equal(vegetativo.cantidad_unidades_productivas, 2);
      assert.equal(vegetativo.area_sembrada_ha, 8);
      assert.equal(etapas.reduce((sum, e) => sum + e.area_sembrada_ha, 0), 18);
    } finally { db.prepare('UPDATE unidades_productivas SET etapa_actual_id = 6 WHERE id = 2').run(); }
  });
  it('excluye jerarquías inactivas y conserva fincas vacías con ceros', async () => {
    const db = getDb();
    db.prepare("UPDATE lotes SET estado = 'INACTIVO' WHERE id = 1").run();
    try {
      assert.equal((await request('/reportes/resumen-general')).data.area_sembrada_ha, 10);
      assert.equal((await request('/reportes/produccion-por-etapa')).data.length, 1);
    } finally { db.prepare("UPDATE lotes SET estado = 'ACTIVO' WHERE id = 1").run(); }
    db.prepare("UPDATE fincas SET estado = 'INACTIVA' WHERE id = 1").run();
    try {
      assert.equal((await request('/reportes/resumen-general')).data.area_sembrada_ha, 0);
      assert.equal((await request('/reportes/areas-por-finca')).data.fincas.length, 1);
      assert.equal((await request('/secciones/1/etapa-actual')).data.en_produccion, false);
      assert.equal((await request('/unidades-productivas/1/etapa', 'PATCH', { etapa_id: 4 })).status, 400);
      assert.equal((await request('/secciones', 'POST', { lote_id: 1, codigo: 'INACTIVA', nombre: 'Inválida', area_total_ha: 1 })).status, 400);
    } finally { db.prepare("UPDATE fincas SET estado = 'ACTIVA' WHERE id = 1").run(); }
    const nueva = await request('/fincas', 'POST', { codigo: 'VACIA', nombre: 'Vacía', ubicacion: 'Pital', area_total_ha: 1 });
    const fila = (await request('/reportes/areas-por-finca')).data.fincas.find((f) => f.finca_id === nueva.data.id);
    assert.equal(fila.cantidad_secciones, 0);
    assert.equal(fila.area_sembrada_ha, 0);
  });
  it('rechaza fechas inexistentes, desactivación de etapa en uso y áreas no numéricas', async () => {
    const unidad = { seccion_id: 2, etapa_id: 2, codigo: 'INVALIDA', area_sembrada_ha: 1, fecha_siembra: '2026-02-30' };
    assert.equal((await request('/unidades-productivas', 'POST', unidad)).status, 400);
    assert.equal((await request('/etapas-productivas/3', 'PATCH', { estado: 'INACTIVA' })).status, 409);
    assert.equal((await request('/fincas', 'POST', { codigo: 'BOOL', nombre: 'Error', ubicacion: 'Pital', area_total_ha: true })).status, 400);
  });
  it('una sección inactiva no figura en producción ni admite cambios de etapa', async () => {
    const db = getDb();
    db.prepare("UPDATE secciones SET estado = 'INACTIVA' WHERE id = 1").run();
    try {
      assert.equal((await request('/secciones/1/etapa-actual')).data.en_produccion, false);
      assert.equal((await request('/unidades-productivas?seccionId=1')).data.length, 0);
      assert.equal((await request('/unidades-productivas/1/etapa', 'PATCH', { etapa_id: 4 })).status, 400);
    } finally { db.prepare("UPDATE secciones SET estado = 'ACTIVA' WHERE id = 1").run(); }
  });
});
