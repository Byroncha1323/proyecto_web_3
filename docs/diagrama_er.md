# Diagrama entidad relación

El esquema corresponde a las siete tablas definidas en [database/schema.sql](../database/schema.sql). Todos los campos de superficie se expresan en hectáreas (`REAL`, redondeados a 4 decimales).

## Vista gráfica (Crow's Foot)

![Diagrama Entidad-Relación del Sistema Agrícola de Piña](diagrama_er.svg)

## Definición en Mermaid (`erDiagram`)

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
    usuarios {
        INTEGER id PK
        TEXT nombre
        TEXT email UK
        TEXT password_hash
        TEXT rol
        INTEGER activo
        TEXT fecha_registro
    }
    fincas {
        INTEGER id PK
        TEXT codigo UK
        TEXT nombre
        TEXT ubicacion
        REAL area_total_ha
        TEXT estado
        TEXT fecha_registro
    }
    lotes {
        INTEGER id PK
        INTEGER finca_id FK
        TEXT codigo
        TEXT nombre
        REAL area_total_ha
        TEXT estado
        TEXT fecha_registro
    }
    secciones {
        INTEGER id PK
        INTEGER lote_id FK
        TEXT codigo
        TEXT nombre
        REAL area_total_ha
        REAL area_sin_preparar_ha
        REAL area_preparada_ha
        REAL area_sembrada_ha
        REAL area_disponible_ha
        TEXT estado_utilizacion
        TEXT estado
        TEXT fecha_registro
    }
    etapas_productivas {
        INTEGER id PK
        TEXT nombre UK
        TEXT descripcion
        INTEGER orden
        INTEGER duracion_estimada_dias
        TEXT estado
        TEXT fecha_registro
    }
    unidades_productivas {
        INTEGER id PK
        INTEGER seccion_id FK
        INTEGER etapa_actual_id FK
        TEXT codigo
        REAL area_sembrada_ha
        TEXT fecha_siembra
        TEXT observaciones
        TEXT estado
        TEXT fecha_registro
    }
    historial_etapas {
        INTEGER id PK
        INTEGER unidad_productiva_id FK
        INTEGER seccion_id FK
        INTEGER etapa_id FK
        TEXT fecha_inicio
        TEXT fecha_fin
        TEXT observaciones
        TEXT estado_registro
        INTEGER registrado_por FK
        TEXT fecha_registro
    }
```

Cada finca tiene cero o muchos lotes; cada lote pertenece a una finca. La misma cardinalidad aplica a lote/secciones, sección/unidades y unidad/historial. Cada registro de historial corresponde a una sección y una etapa. El usuario que lo registró puede ser nulo.

Las claves primarias son enteros autoincrementales. Son únicos el correo del usuario, el código de finca y el nombre de etapa. También son únicos los pares `(finca_id, codigo)`, `(lote_id, codigo)` y `(seccion_id, codigo)` de lotes, secciones y unidades respectivamente.

Las claves foráneas usan `ON DELETE RESTRICT`, salvo `registrado_por`, que usa `SET NULL`. Los `CHECK` restringen roles, estados, áreas positivas o no negativas, orden y duración positivos, y suma de áreas clasificadas menor o igual al total de la sección. Las capacidades entre niveles y la asignación de unidades se validan en los servicios.
