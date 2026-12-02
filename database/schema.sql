-- =============================================================================
-- Base de Datos: Sistema de Control Agrícola de Piña (API REST)
-- Motor compatible: SQLite (node:sqlite) / SQL estándar
-- =============================================================================

PRAGMA foreign_keys = ON;

-- 1. Usuarios y control de acceso (Autenticación y Autorización)
CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    rol TEXT NOT NULL CHECK (rol IN ('ADMIN', 'OPERADOR', 'CONSULTA')),
    activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
    fecha_registro TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Fincas productoras de piña
CREATE TABLE IF NOT EXISTS fincas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo TEXT NOT NULL UNIQUE,
    nombre TEXT NOT NULL,
    ubicacion TEXT NOT NULL,
    area_total_ha REAL NOT NULL CHECK (area_total_ha > 0),
    estado TEXT NOT NULL DEFAULT 'ACTIVA' CHECK (estado IN ('ACTIVA', 'INACTIVA')),
    fecha_registro TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 3. Lotes (divisiones físicas de una finca)
CREATE TABLE IF NOT EXISTS lotes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    finca_id INTEGER NOT NULL,
    codigo TEXT NOT NULL,
    nombre TEXT NOT NULL,
    area_total_ha REAL NOT NULL CHECK (area_total_ha > 0),
    estado TEXT NOT NULL DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO', 'INACTIVO')),
    fecha_registro TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (finca_id) REFERENCES fincas(id) ON DELETE RESTRICT,
    UNIQUE (finca_id, codigo)
);

-- 4. Secciones (unidades básicas de control de área dentro de un lote)
CREATE TABLE IF NOT EXISTS secciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lote_id INTEGER NOT NULL,
    codigo TEXT NOT NULL,
    nombre TEXT NOT NULL,
    area_total_ha REAL NOT NULL CHECK (area_total_ha > 0),
    area_sin_preparar_ha REAL NOT NULL DEFAULT 0 CHECK (area_sin_preparar_ha >= 0),
    area_preparada_ha REAL NOT NULL DEFAULT 0 CHECK (area_preparada_ha >= 0),
    area_sembrada_ha REAL NOT NULL DEFAULT 0 CHECK (area_sembrada_ha >= 0),
    area_disponible_ha REAL NOT NULL DEFAULT 0 CHECK (area_disponible_ha >= 0),
    estado_utilizacion TEXT NOT NULL DEFAULT 'DISPONIBLE'
        CHECK (estado_utilizacion IN ('DISPONIBLE', 'SIN_PREPARAR', 'PREPARADA', 'EN_PRODUCCION', 'MIXTA', 'INACTIVA')),
    estado TEXT NOT NULL DEFAULT 'ACTIVA' CHECK (estado IN ('ACTIVA', 'INACTIVA')),
    fecha_registro TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (lote_id) REFERENCES lotes(id) ON DELETE RESTRICT,
    UNIQUE (lote_id, codigo),
    CHECK (ROUND(area_sin_preparar_ha + area_preparada_ha + area_sembrada_ha + area_disponible_ha, 4) <= ROUND(area_total_ha, 4))
);

-- 5. Catálogo de etapas productivas del cultivo de piña
CREATE TABLE IF NOT EXISTS etapas_productivas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL UNIQUE,
    descripcion TEXT,
    orden INTEGER NOT NULL CHECK (orden > 0),
    duracion_estimada_dias INTEGER CHECK (duracion_estimada_dias IS NULL OR duracion_estimada_dias > 0),
    estado TEXT NOT NULL DEFAULT 'ACTIVA' CHECK (estado IN ('ACTIVA', 'INACTIVA')),
    fecha_registro TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 6. Unidades productivas (subdivisiones sembradas independientes dentro de una sección)
CREATE TABLE IF NOT EXISTS unidades_productivas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    seccion_id INTEGER NOT NULL,
    etapa_actual_id INTEGER NOT NULL,
    codigo TEXT NOT NULL,
    area_sembrada_ha REAL NOT NULL CHECK (area_sembrada_ha > 0),
    fecha_siembra TEXT NOT NULL,
    observaciones TEXT,
    estado TEXT NOT NULL DEFAULT 'ACTIVA' CHECK (estado IN ('ACTIVA', 'FINALIZADA', 'INACTIVA')),
    fecha_registro TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (seccion_id) REFERENCES secciones(id) ON DELETE RESTRICT,
    FOREIGN KEY (etapa_actual_id) REFERENCES etapas_productivas(id) ON DELETE RESTRICT,
    UNIQUE (seccion_id, codigo)
);

-- 7. Historial de etapas productivas por unidad productiva / sección
CREATE TABLE IF NOT EXISTS historial_etapas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    unidad_productiva_id INTEGER NOT NULL,
    seccion_id INTEGER NOT NULL,
    etapa_id INTEGER NOT NULL,
    fecha_inicio TEXT NOT NULL,
    fecha_fin TEXT,
    observaciones TEXT,
    estado_registro TEXT NOT NULL DEFAULT 'ACTIVA' CHECK (estado_registro IN ('ACTIVA', 'FINALIZADA')),
    registrado_por INTEGER,
    fecha_registro TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (unidad_productiva_id) REFERENCES unidades_productivas(id) ON DELETE RESTRICT,
    FOREIGN KEY (seccion_id) REFERENCES secciones(id) ON DELETE RESTRICT,
    FOREIGN KEY (etapa_id) REFERENCES etapas_productivas(id) ON DELETE RESTRICT,
    FOREIGN KEY (registrado_por) REFERENCES usuarios(id) ON DELETE SET NULL
);

-- Índices para acelerar consultas jerárquicas y reportes
CREATE INDEX IF NOT EXISTS idx_lotes_finca ON lotes(finca_id);
CREATE INDEX IF NOT EXISTS idx_secciones_lote ON secciones(lote_id);
CREATE INDEX IF NOT EXISTS idx_unidades_seccion ON unidades_productivas(seccion_id);
CREATE INDEX IF NOT EXISTS idx_unidades_etapa ON unidades_productivas(etapa_actual_id);
CREATE INDEX IF NOT EXISTS idx_historial_unidad ON historial_etapas(unidad_productiva_id);
CREATE INDEX IF NOT EXISTS idx_historial_seccion ON historial_etapas(seccion_id);
