# Documentación de endpoints

URL base: `http://localhost:3000`. Las solicitudes y respuestas usan JSON (`Content-Type: application/json`). Todas las rutas de negocio requieren `Authorization: Bearer <token>`.

## Formato y permisos

Respuesta de consulta individual: `{ "ok": true, "data": { ... } }`. Las listas de recursos, lotes por finca, secciones por lote y reportes por lote/sección incluyen `total` y `data: [...]`. Las creaciones devuelven `201`, las consultas, actualizaciones y eliminaciones lógicas `200`. Las mutaciones también incluyen un `message`.

En las tablas, **Todos** significa ADMIN, OPERADOR y CONSULTA; **Gestión** significa ADMIN y OPERADOR. PUT y PATCH usan actualización parcial: los campos omitidos conservan su valor.

| Código | Situación |
|---|---|
| 400 | Campos, fechas, identificadores, filtros o áreas inválidos |
| 401 | Credenciales incorrectas, token ausente, inválido o expirado |
| 403 | Usuario autenticado sin el rol necesario |
| 404 | Recurso o endpoint inexistente |
| 409 | Código/nombre duplicado o etapa en uso al desactivarla |
| 429 | Límite general o de login excedido; esperar `Retry-After` |

Ejemplo de error sin autenticación (`401`):

```json
{"ok":false,"error":{"code":"UNAUTHENTICATED","message":"Se requiere un token Bearer."}}
```

Otros errores usan la misma estructura `error.code` y `error.message`; pueden incluir `details`. `403` usa `FORBIDDEN`; `429` usa `RATE_LIMIT_EXCEEDED` o `AUTH_RATE_LIMIT_EXCEEDED`.

## Salud y autenticación

| Método | Ruta | Permiso | Uso |
|---|---|---|---|
| GET | `/api/health` | Público | Estado del servidor |
| POST | `/api/auth/login` | Público | Emitir token Sanctum |
| POST | `/api/auth/logout` | Todos | Revocar token Sanctum actual |
| POST | `/api/auth/register` | ADMIN | Crear usuario y asignar rol |
| GET | `/api/auth/me` | Todos | Usuario actual |
| GET | `/api/auth/usuarios` | ADMIN | Lista sin hashes de contraseña |

Login:

```json
{"email":"admin@pinaagro.cr","password":"Admin123!"}
```

Respuesta `200`: `data` contiene `token`, `tokenType: "Bearer"`, `expiresIn` y `usuario` (`id`, `nombre`, `email`, `rol`). Usar `data.token` en las demás solicitudes.

Registro de usuario:

```json
{"nombre":"Operador de campo","email":"campo@example.com","password":"Campo123!","rol":"OPERADOR"}
```

Roles permitidos: ADMIN, OPERADOR, CONSULTA (predeterminado). Contraseña mínima: 6 caracteres. Devuelve `201` con el usuario creado, sin contraseña ni hash.

## RF-01 Fincas

| Método | Ruta | Permiso | Uso |
|---|---|---|---|
| POST | `/api/fincas` | ADMIN | Crear finca |
| GET | `/api/fincas` | Todos | Listar; `estado=ACTIVA\|INACTIVA`, `incluirInactivas=true` |
| GET | `/api/fincas/:id` | Todos | Consultar finca |
| PUT/PATCH | `/api/fincas/:id` | ADMIN | Actualizar |
| DELETE | `/api/fincas/:id` | ADMIN | Estado INACTIVA |
| GET | `/api/fincas/:id/lotes` | Todos | Lotes activos; `incluirInactivos=true` |
| POST | `/api/fincas/:id/lotes` | Gestión | Crear lote en la finca |
| GET | `/api/fincas/:id/resumen` | Todos | Estructura, distribución y producción por etapa |

Crear finca (todos estos campos son obligatorios):

```json
{"codigo":"FIN-DEMO","nombre":"Finca demostración","ubicacion":"Pital, San Carlos","area_total_ha":50}
```

`estado` es opcional, predeterminado ACTIVA. `data` devuelve esos campos más `id`, `estado` y `fecha_registro`. El resumen devuelve `finca`, `resumen_estructura`, `distribucion_areas_ha` y `produccion_por_etapa`. Para la finca 1 semilla, la distribución es `sin_preparar: 7`, `preparada: 9`, `sembrada: 18`, `disponible: 13`.

## RF-02 Lotes

| Método | Ruta | Permiso | Uso |
|---|---|---|---|
| POST | `/api/lotes` | Gestión | Crear lote con finca_id |
| GET | `/api/lotes` | Todos | Listar; `fincaId`, `estado=ACTIVO\|INACTIVO`, `incluirInactivos=true` |
| GET | `/api/lotes/:id` | Todos | Consultar lote |
| PUT/PATCH | `/api/lotes/:id` | Gestión | Actualizar |
| DELETE | `/api/lotes/:id` | ADMIN | Estado INACTIVO |
| GET | `/api/lotes/:id/secciones` | Todos | Secciones; `incluirInactivas=true` |
| GET | `/api/lotes/:id/resumen` | Todos | Estructura y distribución del lote |

Crear lote:

```json
{"finca_id":1,"codigo":"LOT-DEMO","nombre":"Lote demostración","area_total_ha":5}
```

En `POST /api/fincas/1/lotes` se omite `finca_id`: lo determina la ruta. `estado` es opcional (ACTIVO). Los demás campos son obligatorios. La respuesta incluye `id` y `fecha_registro`. No se permite exceder la capacidad de la finca ni reducir la superficie bajo la suma de secciones activas. El resumen contiene `lote`, `resumen_estructura` y `distribucion_areas_ha`.

## RF-03 Secciones y RF-04 Áreas

| Método | Ruta | Permiso | Uso |
|---|---|---|---|
| POST | `/api/secciones` | Gestión | Crear sección |
| GET | `/api/secciones` | Todos | Filtrar por `loteId`, `fincaId`, `estado`, `incluirInactivas=true`, `condicion` |
| GET | `/api/secciones/:id` | Todos | Consultar sección |
| PUT/PATCH | `/api/secciones/:id` | Gestión | Actualizar datos y/o áreas |
| DELETE | `/api/secciones/:id` | ADMIN | Estado y utilización INACTIVA |
| GET | `/api/secciones/:id/areas` | Todos | Distribución completa |
| PATCH | `/api/secciones/:id/areas` | Gestión | Redistribuir áreas |
| GET | `/api/secciones/:id/areas/total` | Todos | Área total |
| GET | `/api/secciones/:id/areas/sin-preparar` | Todos | Pendiente de preparación |
| GET | `/api/secciones/:id/areas/preparada` | Todos | Preparada sin sembrar |
| GET | `/api/secciones/:id/areas/sembrada` | Todos | Sembrada |
| GET | `/api/secciones/:id/areas/disponible` | Todos | Disponible sin incorporar al proceso |
| GET | `/api/secciones/:id/etapa-actual` | Todos | Etapas de sus unidades y bandera en_produccion |
| GET | `/api/secciones/:id/historial-etapas` | Todos | Historial conjunto de unidades |

`condicion` admite `sin_preparar`, `preparada`, `sembrada`, `disponible`, `en_produccion`; devuelve las secciones con área positiva en esa categoría.

Crear sección: `lote_id`, `codigo`, `nombre`, `area_total_ha` obligatorios. Estado opcional ACTIVA. Si no se envían áreas, toda la superficie queda disponible.

```json
{"lote_id":1,"codigo":"SEC-DEMO","nombre":"Sección demostración","area_total_ha":2}
```

Redistribuir 2 ha (`PATCH /api/secciones/:id/areas`):

```json
{"area_sin_preparar_ha":0.2,"area_preparada_ha":0.3,"area_sembrada_ha":1,"area_disponible_ha":0.5}
```

Respuesta `200`:

```json
{
  "ok": true,
  "message": "Operación realizada correctamente.",
  "data": {
    "seccion_id": 5,
    "codigo": "SEC-DEMO",
    "nombre": "Sección demostración",
    "estado_utilizacion": "MIXTA",
    "area_total_ha": 2,
    "distribucion_ha": {"sin_preparar":0.2,"preparada":0.3,"sembrada":1,"disponible":0.5},
    "suma_clasificada_ha": 2,
    "area_sin_clasificar_ha": 0
  }
}
```

El identificador es ilustrativo: usar el devuelto al crear. La suma no debe superar el total (`400 AREA_DISTRIBUTION_EXCEEDED`). No se puede reducir la siembra por debajo de las unidades activas (`400 SEMBRADA_BELOW_UNIDADES`). Las subrutas de área devuelven `seccion_id`, `codigo`, `tipo` y el campo `area_*_ha` correspondiente.

## RF-05 Etapas y unidades productivas

| Método | Ruta | Permiso | Uso |
|---|---|---|---|
| POST | `/api/etapas-productivas` | ADMIN | Registrar etapa |
| GET | `/api/etapas-productivas` | Todos | Catálogo ordenado; `estado`, `incluirInactivas=true` |
| GET | `/api/etapas-productivas/:id` | Todos | Detalle |
| PUT/PATCH | `/api/etapas-productivas/:id` | ADMIN | Actualizar |
| DELETE | `/api/etapas-productivas/:id` | ADMIN | Desactivar; 409 si está en uso |
| GET | `/api/etapas-productivas/:id/secciones` | Todos | Secciones y unidades sembradas en la etapa |
| POST | `/api/unidades-productivas` | Gestión | Asociar área sembrada a una etapa |
| GET | `/api/unidades-productivas` | Todos | Filtrar por `seccionId`, `etapaId`, `estado=ACTIVA\|INACTIVA\|FINALIZADA` |
| GET | `/api/unidades-productivas/:id` | Todos | Detalle y etapa vigente |
| PATCH | `/api/unidades-productivas/:id/etapa` | Gestión | Cambiar etapa y registrar historial |
| GET | `/api/unidades-productivas/:id/etapa-actual` | Todos | Unidad y etapa actual |
| GET | `/api/unidades-productivas/:id/historial` | Todos | Evolución cronológica |

Crear etapa: `nombre` y `orden` entero positivo obligatorios. `descripcion`, `duracion_estimada_dias` (entero positivo o null) y `estado` (ACTIVA/INACTIVA) opcionales.

```json
{"nombre":"Etapa de prueba","orden":10,"descripcion":"Demostración del catálogo","duracion_estimada_dias":15}
```

Crear unidad (usar una sección con al menos 1 ha sembrada sin asignar a otras unidades):

```json
{"seccion_id":5,"codigo":"UP-DEMO","area_sembrada_ha":1,"etapa_actual_id":2,"fecha_siembra":"2026-11-01","observaciones":"Siembra inicial"}
```

Todos los campos salvo `observaciones` son obligatorios. `etapa_id` se acepta como alias de `etapa_actual_id`. `201` devuelve la unidad con `etapa_actual` (id, nombre, orden, duración y fecha de inicio), sección, lote y finca. La creación registra el primer historial automáticamente. Se rechaza una sección sin área sembrada (`400 SECCION_SIN_AREA_SEMBRADA`) o la sobreasignación (`400 AREA_EXCEDIDA`).

Cambio de etapa:

```json
{"etapa_id":3,"fecha_cambio":"2026-11-15","observaciones":"Inicio del desarrollo vegetativo"}
```

`fecha_cambio` es opcional (fecha UTC actual); acepta `fecha_inicio` como alias. La fecha no puede ser anterior a la vigente (`400 INVALID_DATE_RANGE`). No se acepta repetir la etapa actual (`400 SAME_ETAPA`). Devuelve `200` con la unidad actualizada.

El historial devuelve `unidad_productiva`, `etapa_actual`, `total_registros` e `historial`: cada entrada contiene sección, unidad, etapa, `fecha_inicio`, `fecha_fin` (null si vigente), observaciones, `estado_registro`, usuario y fecha de registro. Para cambiar la etapa de una sección se cambia la de su unidad, o de cada unidad si contiene varias superficies sembradas independientemente.

## RF-06 Reportes

Todas las rutas son GET y permiten los tres roles. Excluyen fincas, lotes y secciones inactivos.

| Ruta | Filtros | Contenido de data |
|---|---|---|
| `/api/reportes/resumen-general` | Ninguno | Totales de secciones y hectáreas por condición |
| `/api/reportes/areas-por-finca` | Ninguno | `{fincas: [...], totales: {...}}` |
| `/api/reportes/areas-por-lote` | `fincaId` | Lista con lote, finca, área física y distribución; incluye total fuera de data |
| `/api/reportes/areas-por-seccion` | `fincaId`, `loteId` | Lista con sección, lote, finca y distribución; incluye total fuera de data |
| `/api/reportes/produccion-por-etapa` | Ninguno | Lista de etapas con producción activa |

Resumen general con datos iniciales (`200`):

```json
{"ok":true,"data":{"cantidad_secciones":4,"area_total_ha":72,"area_sin_preparar_ha":7,"area_preparada_ha":9,"area_sembrada_ha":18,"area_disponible_ha":38}}
```

Cada fila por finca contiene `finca_id`, `codigo`, `nombre`, `area_total_ha` de la finca, `cantidad_lotes`, `cantidad_secciones`, `area_en_secciones_ha` y los cuatro campos de distribución `area_*_ha`. Los lotes tienen la misma distribución con `lote_id`, `finca_id`, área física y cantidad de secciones. En el resumen general, `area_total_ha` suma solamente las secciones incluidas. Un filtro válido sin coincidencias devuelve lista vacía; uno inválido devuelve `400 INVALID_ID`.

Producción por etapa, fila de ejemplo:

```json
{"etapa_id":3,"etapa":"Desarrollo vegetativo","cantidad_secciones":1,"cantidad_unidades_productivas":1,"area_sembrada_ha":5}
```

Se cuentan secciones distintas dentro de cada etapa y se suma la superficie de las unidades, evitando repetir el área completa de una sección. Si una sección está dividida entre etapas puede contarse en varias filas; su superficie se reparte por unidades. La siembra todavía sin unidad no tiene etapa atribuida.

## Prueba reproducible

Seguir el flujo del [README](../README.md): iniciar, login, crear sección, distribuir áreas, crear unidad, cambiar etapa, consultar historial y reportes. La carpeta `bruno` contiene solicitudes para estos recursos y casos de seguridad. `php artisan test` verifica la API con datos aislados.
