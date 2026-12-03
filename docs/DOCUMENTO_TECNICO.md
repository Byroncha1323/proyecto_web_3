# Documento técnico

La API administra fincas, lotes, secciones, áreas y etapas del cultivo de piña. Los seis requisitos funcionales del enunciado se implementan en rutas REST con persistencia SQLite, autenticación JWT, autorización por rol y limitación de solicitudes.

## Arquitectura y persistencia

![Arquitectura en Capas y Pipeline de Seguridad](diagrama_arquitectura.svg)

Se implementa una arquitectura modular en capas con Node.js, Express y SQLite nativo (`node:sqlite`). `src/app.js` configura la aplicación y los middlewares de seguridad; `src/routes` valida parámetros y permisos; `src/services` concentra las reglas de negocio, validaciones de capacidad y transacciones. Los errores operacionales devuelven un formato JSON uniforme y todas las consultas usan sentencias preparadas parametrizadas.

Según la aclaración del docente, la referencia a JSON Server en el enunciado corresponde a la API y no debe utilizarse JSON Server. La solución utiliza Express para implementar los recursos, validaciones, transacciones, permisos e historial solicitados, con persistencia en SQLite. No requiere ejecutar un segundo servidor ni una base externa.

`database/schema.sql` crea las siete tablas, índices, claves foráneas y restricciones. `src/db/init.js` crea usuarios con contraseñas bcrypt y carga `database/seed.sql` en una base nueva. El arranque no vuelve a insertar los datos de demostración si ya existe el catálogo. `db:reset` elimina la base indicada por `DB_PATH` y vuelve a crearla. El diagrama está en [diagrama_er.md](diagrama_er.md).

## Jerarquía y eliminación lógica

Cada lote pertenece a una finca, cada sección a un lote y cada unidad productiva a una sección. Los códigos de lotes, secciones y unidades son únicos dentro de su padre. Los servicios rechazan referencias inexistentes, códigos duplicados y exceso de capacidad: lotes activos dentro del área de finca y secciones activas dentro del área de lote. Tampoco se puede reducir el área del padre por debajo de la asignada.

Eliminar una finca, lote o sección cambia su estado; conserva los datos y el historial. Los reportes globales excluyen una sección cuando ella, su lote o su finca están inactivos. No se borran descendientes en cascada. Las consultas por identificador conservan acceso a registros desactivados para trazabilidad.

## Distribución de áreas

Cada superficie se registra en una sola categoría:

- `area_sin_preparar_ha`: terreno incorporado al control productivo pendiente de preparación.
- `area_preparada_ha`: preparado sin siembra.
- `area_sembrada_ha`: efectivamente sembrado.
- `area_disponible_ha`: reserva sin incorporar al proceso, sin preparación ni siembra.

La distinción entre sin preparar y disponible resuelve las dos categorías similares del enunciado sin sumarlas dos veces. Las cuatro áreas son no negativas y su suma no supera `area_total_ha`. Se permiten superficies todavía sin clasificar porque el enunciado exige suma menor o igual al total; se exponen como `area_sin_clasificar_ha` en la consulta de sección. Se redondea a cuatro decimales. Crear una sección sin distribución asigna todo a disponible. En PATCH los campos omitidos conservan su valor: al trasladar área entre categorías deben enviarse ambos valores.

El estado de utilización se calcula con la distribución: un solo tipo positivo produce su condición, varios producen `MIXTA` y una sección desactivada produce `INACTIVA`. El área sembrada no puede bajar de la suma de unidades activas. Una sección sin siembra no aparece en producción.

## Etapas e historial

El catálogo contiene las nueve etapas de referencia y se administra por endpoints. Las unidades permiten superficies de una misma sección con distintas fechas de siembra y etapas. Para asociar una etapa se registra una unidad sobre área ya sembrada; si toda la sección tiene la misma etapa basta una unidad que abarque esa superficie. La suma de unidades activas no supera la superficie sembrada de la sección.

Crear una unidad inserta su primer historial en una transacción. Cambiar de etapa cierra el registro vigente con fecha final y estado `FINALIZADA`, crea otro `ACTIVA` y actualiza la unidad dentro de una única transacción (`BEGIN IMMEDIATE ... COMMIT`). Cualquier error revierte todas las operaciones. Las fechas tienen formato `YYYY-MM-DD`, deben existir en el calendario y el cambio no puede preceder al inicio vigente. Se registran observaciones, usuario y fechas. La sección permite consultar las etapas de todas sus unidades y su historial conjunto. Las etapas en uso por unidades activas no se pueden desactivar mediante DELETE ni PATCH/PUT.

```mermaid
sequenceDiagram
    participant C as Cliente (ADMIN / OPERADOR)
    participant R as unidades.routes.js
    participant S as unidades.service.js
    participant DB as SQLite (runInTransaction)

    C->>R: PATCH /api/unidades-productivas/:id/etapa
    R->>S: cambiarEtapaUnidad(id, payload, userId)
    S->>DB: Validar jerarquía activa, etapa activa y rango de fechas
    S->>DB: BEGIN IMMEDIATE
    S->>DB: UPDATE historial_etapas SET estado_registro='FINALIZADA', fecha_fin=?
    S->>DB: INSERT INTO historial_etapas (..., estado_registro='ACTIVA')
    S->>DB: UPDATE unidades_productivas SET etapa_actual_id=?
    S->>DB: COMMIT
    S-->>R: Unidad actualizada con nueva etapa vigente
    R-->>C: 200 OK { ok: true, data }
```

## Reportes

RF-06 ofrece resumen general y distribución por finca, lote, sección y etapa. Los totales de preparación, siembra, pendientes y disponibilidad proceden de las secciones activas de jerarquías activas, sumadas una sola vez. El área total del resumen general es la superficie de secciones incluidas; no debe confundirse con la superficie completa de las fincas. Los reportes por finca y lote muestran tanto el área física del padre como el área de sus secciones. Una finca o lote activo sin secciones aparece con ceros.

La producción por etapa suma áreas de unidades y cuenta secciones distintas por etapa. Una sección con dos etapas aparece una vez en cada etapa; esas cantidades de secciones no se suman para obtener un total global distinto. Las superficies sembradas aún sin unidad están en el reporte de áreas, pero no tienen etapa asignada y no se atribuyen a ninguna etapa.

## Autenticación, autorización y consumo

El login valida contraseña bcrypt y emite JWT con caducidad configurable. `authenticate` verifica el token y el usuario activo (`401`). `authorize` verifica roles (`403`). ADMIN administra todo; OPERADOR gestiona lotes, secciones, áreas y unidades; CONSULTA solo consulta. Todas las rutas de negocio requieren token.

El límite general usa el usuario del JWT válido o la IP del cliente. El login tiene un límite adicional por IP. Los valores se configuran en `.env`; al excederlos se devuelve `429` con encabezados de límite y reintento. Los errores de validación, inexistencia y conflicto devuelven `400`, `404` y `409` respectivamente.

## Verificación y ejecución

[README.md](../README.md) describe instalación, variables, arranque, ejemplos y uso de Bruno. `npm test` ejecuta todos los archivos `tests/*.test.js` sobre bases en memoria y puertos temporales, sin modificar la base de uso local. Las pruebas verifican CRUD, capacidades, distribución, subdivisiones, transacciones de historial, filtros, agregados conocidos, exclusión de inactivos, tokens, permisos y respuesta `429`.
