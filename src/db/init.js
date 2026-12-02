const fs = require('node:fs');
const path = require('node:path');
const bcrypt = require('bcryptjs');
const { getDb } = require('./connection');

const SCHEMA_PATH = path.join(__dirname, '../../database/schema.sql');
const SEED_PATH = path.join(__dirname, '../../database/seed.sql');

/**
 * Inserta los usuarios base del sistema si todavía no existen.
 * Las contraseñas se almacenan con bcrypt.
 * @param {import('node:sqlite').DatabaseSync} db
 */
function seedDefaultUsers(db) {
  const existingCount = db.prepare('SELECT COUNT(*) AS total FROM usuarios').get().total;
  if (existingCount > 0) {
    return;
  }

  const users = [
    {
      nombre: 'Administrador General (Byron)',
      email: 'admin@pinaagro.cr',
      password: 'Admin123!',
      rol: 'ADMIN'
    },
    {
      nombre: 'Operador Agrícola',
      email: 'operador@pinaagro.cr',
      password: 'Operador123!',
      rol: 'OPERADOR'
    },
    {
      nombre: 'Usuario Consulta',
      email: 'consulta@pinaagro.cr',
      password: 'Consulta123!',
      rol: 'CONSULTA'
    }
  ];

  const insertStmt = db.prepare(
    'INSERT INTO usuarios (nombre, email, password_hash, rol, activo) VALUES (?, ?, ?, ?, 1)'
  );

  for (const user of users) {
    const hash = bcrypt.hashSync(user.password, 10);
    insertStmt.run(user.nombre, user.email, hash, user.rol);
  }
}

/**
 * Inicializa el esquema de base de datos y opcionalmente carga los datos semilla.
 * @param {{ dbPath?: string, seed?: boolean }} [options]
 */
function initializeDatabase(options = {}) {
  const { dbPath, seed = true } = options;
  const db = getDb(dbPath);
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);

  if (seed) {
    // Primero creamos usuarios para que las FK de historial_etapas (registrado_por = 1) sean válidas
    seedDefaultUsers(db);

    const stagesCount = db.prepare('SELECT COUNT(*) AS total FROM etapas_productivas').get().total;
    if (stagesCount === 0) {
      const seedSql = fs.readFileSync(SEED_PATH, 'utf8');
      db.exec(seedSql);
    }
  }

  return db;
}

module.exports = {
  initializeDatabase,
  seedDefaultUsers
};
