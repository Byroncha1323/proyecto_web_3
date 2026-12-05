require('dotenv').config();
const { initializeDatabase } = require('./db/init');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT || 3000);

// Inicializa esquema SQLite y carga datos semilla si la base es nueva
initializeDatabase({ seed: true });
const app = createApp();

app.listen(PORT, () => {
  console.log(`API REST Piña Agro ejecutándose en http://localhost:${PORT}`);
  console.log(`Healthcheck disponible en http://localhost:${PORT}/api/health`);
});
