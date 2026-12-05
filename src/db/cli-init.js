/**
 * Script CLI de inicialización y reinicio limpio de la base de datos SQLite.
 * Uso: npm run db:init | npm run db:reset
 */
require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const { initializeDatabase } = require('./init');
const { closeDb } = require('./connection');

const dbPath = process.env.DB_PATH || path.join(__dirname, '../../database/pina_agro.db');
const shouldReset = process.argv.includes('--reset');

if (shouldReset && dbPath !== ':memory:' && fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
  console.log(`Base de datos eliminada para reinicio: ${dbPath}`);
}

initializeDatabase({ dbPath, seed: true });
closeDb();
console.log(`Base de datos inicializada correctamente en: ${dbPath}`);
