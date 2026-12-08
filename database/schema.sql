-- Referencia SQLite del esquema generado por las migraciones Laravel.

-- El mecanismo de instalación recomendado es: php artisan migrate --seed.

PRAGMA foreign_keys = ON;

CREATE TABLE "usuarios" ("id" integer primary key autoincrement not null, "nombre" varchar not null, "email" varchar not null, "password_hash" varchar not null, "rol" varchar check ("rol" in ('ADMIN', 'OPERADOR', 'CONSULTA')) not null, "activo" tinyint(1) not null default '1', "fecha_registro" datetime not null default CURRENT_TIMESTAMP);

CREATE TABLE "fincas" ("id" integer primary key autoincrement not null, "codigo" varchar not null, "nombre" varchar not null, "ubicacion" varchar not null, "area_total_ha" numeric not null, "estado" varchar check ("estado" in ('ACTIVA', 'INACTIVA')) not null default 'ACTIVA', "fecha_registro" datetime not null default CURRENT_TIMESTAMP);

CREATE TABLE "lotes" ("id" integer primary key autoincrement not null, "finca_id" integer not null, "codigo" varchar not null, "nombre" varchar not null, "area_total_ha" numeric not null, "estado" varchar check ("estado" in ('ACTIVO', 'INACTIVO')) not null default 'ACTIVO', "fecha_registro" datetime not null default CURRENT_TIMESTAMP, foreign key("finca_id") references "fincas"("id") on delete restrict);

CREATE TABLE "secciones" ("id" integer primary key autoincrement not null, "lote_id" integer not null, "codigo" varchar not null, "nombre" varchar not null, "area_total_ha" numeric not null, "area_sin_preparar_ha" numeric not null default '0', "area_preparada_ha" numeric not null default '0', "area_sembrada_ha" numeric not null default '0', "area_disponible_ha" numeric not null default '0', "estado_utilizacion" varchar check ("estado_utilizacion" in ('DISPONIBLE', 'SIN_PREPARAR', 'PREPARADA', 'EN_PRODUCCION', 'MIXTA', 'INACTIVA')) not null default 'DISPONIBLE', "estado" varchar check ("estado" in ('ACTIVA', 'INACTIVA')) not null default 'ACTIVA', "fecha_registro" datetime not null default CURRENT_TIMESTAMP, foreign key("lote_id") references "lotes"("id") on delete restrict);

CREATE TABLE "etapas_productivas" ("id" integer primary key autoincrement not null, "nombre" varchar not null, "descripcion" text, "orden" integer not null, "duracion_estimada_dias" integer, "estado" varchar check ("estado" in ('ACTIVA', 'INACTIVA')) not null default 'ACTIVA', "fecha_registro" datetime not null default CURRENT_TIMESTAMP);

CREATE TABLE "unidades_productivas" ("id" integer primary key autoincrement not null, "seccion_id" integer not null, "etapa_actual_id" integer not null, "codigo" varchar not null, "area_sembrada_ha" numeric not null, "fecha_siembra" date not null, "observaciones" text, "estado" varchar check ("estado" in ('ACTIVA', 'FINALIZADA', 'INACTIVA')) not null default 'ACTIVA', "fecha_registro" datetime not null default CURRENT_TIMESTAMP, foreign key("seccion_id") references "secciones"("id") on delete restrict, foreign key("etapa_actual_id") references "etapas_productivas"("id") on delete restrict);

CREATE TABLE "historial_etapas" ("id" integer primary key autoincrement not null, "unidad_productiva_id" integer not null, "seccion_id" integer not null, "etapa_id" integer not null, "fecha_inicio" date not null, "fecha_fin" date, "observaciones" text, "estado_registro" varchar check ("estado_registro" in ('ACTIVA', 'FINALIZADA')) not null default 'ACTIVA', "registrado_por" integer, "fecha_registro" datetime not null default CURRENT_TIMESTAMP, foreign key("unidad_productiva_id") references "unidades_productivas"("id") on delete restrict, foreign key("seccion_id") references "secciones"("id") on delete restrict, foreign key("etapa_id") references "etapas_productivas"("id") on delete restrict, foreign key("registrado_por") references "usuarios"("id") on delete set null);

CREATE TABLE "personal_access_tokens" ("id" integer primary key autoincrement not null, "tokenable_type" varchar not null, "tokenable_id" integer not null, "name" text not null, "token" varchar not null, "abilities" text, "last_used_at" datetime, "expires_at" datetime, "created_at" datetime, "updated_at" datetime);

CREATE UNIQUE INDEX "etapas_productivas_nombre_unique" on "etapas_productivas" ("nombre");

CREATE UNIQUE INDEX "fincas_codigo_unique" on "fincas" ("codigo");

CREATE UNIQUE INDEX "lotes_finca_id_codigo_unique" on "lotes" ("finca_id", "codigo");

CREATE UNIQUE INDEX "secciones_lote_id_codigo_unique" on "secciones" ("lote_id", "codigo");

CREATE UNIQUE INDEX "unidades_productivas_seccion_id_codigo_unique" on "unidades_productivas" ("seccion_id", "codigo");

CREATE UNIQUE INDEX "usuarios_email_unique" on "usuarios" ("email");

CREATE UNIQUE INDEX "personal_access_tokens_token_unique" on "personal_access_tokens" ("token");

CREATE INDEX "personal_access_tokens_tokenable_type_tokenable_id_index" on "personal_access_tokens" ("tokenable_type", "tokenable_id");

CREATE INDEX "personal_access_tokens_expires_at_index" on "personal_access_tokens" ("expires_at");
