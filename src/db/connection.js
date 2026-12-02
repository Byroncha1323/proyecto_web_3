const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

let dbInstance = null;

/**
 * Obtiene o inicializa la conexión singleton de SQLite.
 * Permite usar ':memory:' en pruebas automatizadas o un archivo en disco.
 * @param {string} [customPath]
 * @returns {DatabaseSync}
 */
function getDb(customPath) {
  if (dbInstance) {
    return dbInstance;
  }

  const dbPath = customPath || process.env.DB_PATH || path.join(__dirname, '../../database/pina_agro.db');

  if (dbPath !== ':memory:') {
    const dir = path.dirname(path.resolve(dbPath));
    fs.mkdirSync(dir, { recursive: true });
  }

  dbInstance = new DatabaseSync(dbPath);
  dbInstance.exec('PRAGMA foreign_keys = ON;');
  return dbInstance;
}

/**
 * Cierra la conexión actual (útil en pruebas o apagado ordenado).
 */
function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

/**
 * Ejecuta una función dentro de una transacción SQLite atómica.
 * @template T
 * @param {DatabaseSync} db
 * @param {() => T} fn
 * @returns {T}
 */
function runInTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

module.exports = {
  getDb,
  closeDb,
  runInTransaction
};
