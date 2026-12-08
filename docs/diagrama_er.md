# Diagrama entidad relación

El esquema corresponde a las siete tablas de negocio más la tabla `personal_access_tokens` de Laravel Sanctum, creadas por las [migraciones Laravel](../database/migrations/2026_12_08_000001_create_agricultural_tables.php). Los campos de área usan DECIMAL(14,4) y se expresan en hectáreas. SQLite aplica su afinidad numérica; las reglas y el redondeo se validan en la API.

![Diagrama entidad relación](diagrama_er.svg)

```mermaid
erDiagram
    fincas ||--o{ lotes : contiene
    lotes ||--o{ secciones : contiene
    secciones ||--o{ unidades_productivas : subdivide
    etapas_productivas ||--o{ unidades_productivas : etapa_actual
    unidades_productivas ||--o{ historial_etapas : registra
    secciones ||--o{ historial_etapas : conserva
    etapas_productivas ||--o{ historial_etapas : identifica
    usuarios o|--o{ historial_etapas : registra
    usuarios ||--o{ personal_access_tokens : posee
    personal_access_tokens {
        INTEGER id PK
        TEXT tokenable_type
        INTEGER tokenable_id FK
        TEXT name
        TEXT token UK
        TEXT abilities
        TIMESTAMP last_used_at
        TIMESTAMP expires_at
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    usuarios {
        INTEGER id PK
        TEXT nombre
        TEXT email UK
        TEXT password_hash
        TEXT rol
        INTEGER activo
        TIMESTAMP fecha_registro
    }
    fincas {
        INTEGER id PK
        TEXT codigo UK
        TEXT nombre
        TEXT ubicacion
        DECIMAL area_total_ha
        TEXT estado
        TIMESTAMP fecha_registro
    }
    lotes {
        INTEGER id PK
        INTEGER finca_id FK
        TEXT codigo
        TEXT nombre
        DECIMAL area_total_ha
        TEXT estado
        TIMESTAMP fecha_registro
    }
    secciones {
        INTEGER id PK
        INTEGER lote_id FK
        TEXT codigo
        TEXT nombre
        DECIMAL area_total_ha
        DECIMAL area_sin_preparar_ha
        DECIMAL area_preparada_ha
        DECIMAL area_sembrada_ha
        DECIMAL area_disponible_ha
        TEXT estado_utilizacion
        TEXT estado
        TIMESTAMP fecha_registro
    }
    etapas_productivas {
        INTEGER id PK
        TEXT nombre UK
        TEXT descripcion
        INTEGER orden
        INTEGER duracion_estimada_dias
        TEXT estado
        TIMESTAMP fecha_registro
    }
    unidades_productivas {
        INTEGER id PK
        INTEGER seccion_id FK
        INTEGER etapa_actual_id FK
        TEXT codigo
        DECIMAL area_sembrada_ha
        DATE fecha_siembra
        TEXT observaciones
        TEXT estado
        TIMESTAMP fecha_registro
    }
    historial_etapas {
        INTEGER id PK
        INTEGER unidad_productiva_id FK
        INTEGER seccion_id FK
        INTEGER etapa_id FK
        DATE fecha_inicio
        DATE fecha_fin
        TEXT observaciones
        TEXT estado_registro
        INTEGER registrado_por FK
        TIMESTAMP fecha_registro
    }
```

Cada finca tiene cero o muchos lotes; cada lote pertenece a una finca. La misma cardinalidad aplica a lote/secciones, sección/unidades y unidad/historial. Cada registro de historial corresponde a una sección y una etapa. El usuario que lo registró puede ser nulo.

Las claves primarias son enteros autoincrementales. Son únicos el correo del usuario, el código de finca y el nombre de etapa. También son únicos los pares `(finca_id, codigo)`, `(lote_id, codigo)` y `(seccion_id, codigo)` de lotes, secciones y unidades respectivamente.

Las claves foráneas usan `ON DELETE RESTRICT`, salvo `registrado_por`, que usa `SET NULL`. Los `CHECK` restringen roles, estados, áreas positivas o no negativas, orden y duración positivos, y suma de áreas clasificadas menor o igual al total de la sección. Las capacidades entre niveles y la asignación de unidades se validan en los servicios.
