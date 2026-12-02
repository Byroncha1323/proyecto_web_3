# API REST — Control Agrícola de Piña (Proyecto Web 3)

API REST desarrollada con **Node.js, Express y SQLite** para administrar la estructura física (fincas, lotes, secciones), distribución de áreas, catálogo de etapas productivas, unidades productivas con historial de evolución, reportes consolidados, seguridad JWT + RBAC y control de consumo mediante Rate Limiting.

## Requisitos Previos

- **Node.js** `>= 22.5.0` (probado en `v24.21.0`, usa `node:sqlite` nativo sin compilación C++)
- **npm** `>= 10`
- **Bruno** (para ejecutar la colección en `/bruno`)

## Instalación y Arranque Rápido

```bash
npm install
cp .env.example .env   # En PowerShell: Copy-Item .env.example .env
npm start
```

El servidor inicia por defecto en `http://localhost:3000` e inicializa automáticamente la base de datos SQLite en `database/pina_agro.db` ejecutando `database/schema.sql` y `database/seed.sql`.

### Comandos útiles

- `npm start`: Inicia la API en producción/desarrollo.
- `npm run dev`: Inicia con recarga automática (`nodemon`).
- `npm run db:init`: Crea/inicializa la base de datos manualmente.
- `npm run db:reset`: Borra y regenera la base de datos con los datos semilla.
- `npm test`: Ejecuta la suite de pruebas automatizadas (`tests/api.test.js`).

## Estructura del Proyecto

```text
├── bruno/                      # Colección de solicitudes de Bruno (.bru)
├── database/
│   ├── schema.sql              # Script de creación de tablas, FK, CHECK e índices
│   └── seed.sql                # Datos iniciales de prueba y catálogo de 9 etapas
├── docs/
│   ├── DOCUMENTACION_ENDPOINTS.md
│   ├── DOCUMENTO_TECNICO.md
│   ├── diagrama_er.md
│   └── diagrama_er.dbml
├── src/
│   ├── app.js                  # Configuración de Express, middlewares y rutas
│   ├── server.js               # Punto de entrada HTTP
│   ├── db/                     # Conexión SQLite e inicialización
│   ├── middlewares/            # Auth JWT, Autorización RBAC, Rate Limit, Errores
│   ├── routes/                 # Definición de endpoints REST
│   ├── services/               # Lógica y reglas de negocio
│   └── utils/                  # Clases de error y validadores
├── tests/
│   └── api.test.js             # Pruebas funcionales, de negocio, seguridad y rate limit
├── GUIA_EQUIPO.md              # División de módulos e indicaciones para los 5 integrantes
└── README.md
```

## Credenciales Iniciales de Prueba

- **ADMIN**: `admin@pinaagro.cr` / `Admin123!`
- **OPERADOR**: `operador@pinaagro.cr` / `Operador123!`
- **CONSULTA**: `consulta@pinaagro.cr` / `Consulta123!`
