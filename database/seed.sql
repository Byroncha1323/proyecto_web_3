-- =============================================================================
-- Datos iniciales (Seed) para pruebas y demostración del sistema
-- Nota: Los usuarios se crean desde src/db/init.js con bcryptjs para hashes reales.
-- =============================================================================

-- Catálogo de etapas productivas de referencia para el cultivo de piña
INSERT OR IGNORE INTO etapas_productivas (id, nombre, descripcion, orden, duracion_estimada_dias, estado) VALUES
(1, 'Preparación del terreno', 'Subsoleo, rastra, encamado y drenaje previo a la siembra', 1, 30, 'ACTIVA'),
(2, 'Siembra', 'Plantación de corona o colino de piña MD2 en camas preparadas', 2, 15, 'ACTIVA'),
(3, 'Desarrollo vegetativo', 'Crecimiento foliar y radicular de la planta previo a inducción', 3, 180, 'ACTIVA'),
(4, 'Inducción floral', 'Aplicación de tratamiento de forzado floral (etileno/carburo)', 4, 20, 'ACTIVA'),
(5, 'Floración', 'Aparición de inflorescencia y desarrollo inicial de brácteas', 5, 35, 'ACTIVA'),
(6, 'Desarrollo del fruto', 'Llenado y crecimiento del fruto hasta tamaño comercial', 6, 90, 'ACTIVA'),
(7, 'Maduración', 'Cambio de color, acumulación de grados Brix y madurez fisiológica', 7, 25, 'ACTIVA'),
(8, 'Cosecha', 'Recolección manual y traslado de fruta fresca a planta empacadora', 8, 20, 'ACTIVA'),
(9, 'Renovación o preparación para un nuevo ciclo', 'Incorporación de rastrojo y acondicionamiento para ciclo siguiente', 9, 45, 'ACTIVA');

-- Finca inicial
INSERT OR IGNORE INTO fincas (id, codigo, nombre, ubicacion, area_total_ha, estado) VALUES
(1, 'FIN-001', 'Finca La Piñera Dorada', 'Pital, San Carlos, Alajuela, Costa Rica', 120.00, 'ACTIVA'),
(2, 'FIN-002', 'Finca El Valle Tropical', 'Upala, Alajuela, Costa Rica', 85.00, 'ACTIVA');

-- Lotes iniciales
INSERT OR IGNORE INTO lotes (id, finca_id, codigo, nombre, area_total_ha, estado) VALUES
(1, 1, 'LOT-01', 'Lote Norte - Sector A', 40.00, 'ACTIVO'),
(2, 1, 'LOT-02', 'Lote Sur - Sector B', 35.00, 'ACTIVO'),
(3, 2, 'LOT-01', 'Lote Principal Upala', 50.00, 'ACTIVO');

-- Secciones iniciales (con distribución mutuamente excluyente de áreas)
INSERT OR IGNORE INTO secciones (
    id, lote_id, codigo, nombre, area_total_ha,
    area_sin_preparar_ha, area_preparada_ha, area_sembrada_ha, area_disponible_ha,
    estado_utilizacion, estado
) VALUES
(1, 1, 'SEC-01', 'Sección Norte 1', 15.00, 2.00, 3.00, 8.00, 2.00, 'MIXTA', 'ACTIVA'),
(2, 1, 'SEC-02', 'Sección Norte 2', 12.00, 0.00, 6.00, 0.00, 6.00, 'PREPARADA', 'ACTIVA'),
(3, 2, 'SEC-03', 'Sección Sur 1', 20.00, 5.00, 0.00, 10.00, 5.00, 'MIXTA', 'ACTIVA'),
(4, 3, 'SEC-04', 'Sección Upala 1', 25.00, 0.00, 0.00, 0.00, 25.00, 'DISPONIBLE', 'ACTIVA');

-- Unidades productivas (solo en secciones con area_sembrada_ha > 0)
INSERT OR IGNORE INTO unidades_productivas (
    id, seccion_id, etapa_actual_id, codigo, area_sembrada_ha, fecha_siembra, observaciones, estado
) VALUES
(1, 1, 3, 'UP-SEC1-A', 5.00, '2026-06-15', 'Siembra temprana de variedad MD2', 'ACTIVA'),
(2, 1, 6, 'UP-SEC1-B', 3.00, '2026-03-10', 'Segunda subdivisión sembrada en SEC-01', 'ACTIVA'),
(3, 3, 4, 'UP-SEC3-A', 10.00, '2026-05-01', 'Bloque uniforme en inducción floral', 'ACTIVA');

-- Historial de etapas productivas
INSERT OR IGNORE INTO historial_etapas (
    id, unidad_productiva_id, seccion_id, etapa_id, fecha_inicio, fecha_fin, observaciones, estado_registro, registrado_por
) VALUES
(1, 1, 1, 2, '2026-06-15', '2026-06-30', 'Siembra completada sin contratiempos', 'FINALIZADA', 1),
(2, 1, 1, 3, '2026-07-01', NULL, 'Desarrollo vegetativo vigoroso', 'ACTIVA', 1),
(3, 2, 1, 2, '2026-03-10', '2026-03-25', 'Siembra de lote secundario', 'FINALIZADA', 1),
(4, 2, 1, 3, '2026-03-26', '2026-08-15', 'Crecimiento foliar completo', 'FINALIZADA', 1),
(5, 2, 1, 6, '2026-08-16', NULL, 'Fruto en etapa de llenado', 'ACTIVA', 1),
(6, 3, 3, 2, '2026-05-01', '2026-05-15', 'Siembra inicial sección sur', 'FINALIZADA', 1),
(7, 3, 3, 4, '2026-10-20', NULL, 'Forzado floral aplicado', 'ACTIVA', 1);
