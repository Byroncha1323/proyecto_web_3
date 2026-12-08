<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('usuarios', function (Blueprint $t) {
            $t->id();
            $t->string('nombre');
            $t->string('email')->unique();
            $t->string('password_hash');
            $t->enum('rol', ['ADMIN', 'OPERADOR', 'CONSULTA']);
            $t->boolean('activo')->default(true);
            $t->timestamp('fecha_registro')->useCurrent();
        });
        Schema::create('fincas', function (Blueprint $t) {
            $t->id();
            $t->string('codigo')->unique();
            $t->string('nombre');
            $t->string('ubicacion');
            $t->decimal('area_total_ha', 14, 4);
            $t->enum('estado', ['ACTIVA', 'INACTIVA'])->default('ACTIVA');
            $t->timestamp('fecha_registro')->useCurrent();
        });
        Schema::create('lotes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('finca_id')->constrained('fincas')->restrictOnDelete();
            $t->string('codigo');
            $t->string('nombre');
            $t->decimal('area_total_ha', 14, 4);
            $t->enum('estado', ['ACTIVO', 'INACTIVO'])->default('ACTIVO');
            $t->timestamp('fecha_registro')->useCurrent();
            $t->unique(['finca_id', 'codigo']);
        });
        Schema::create('secciones', function (Blueprint $t) {
            $t->id();
            $t->foreignId('lote_id')->constrained('lotes')->restrictOnDelete();
            $t->string('codigo');
            $t->string('nombre');
            $t->decimal('area_total_ha', 14, 4);
            foreach (['sin_preparar', 'preparada', 'sembrada', 'disponible'] as $area) {
                $t->decimal('area_'.$area.'_ha', 14, 4)->default(0);
            }
            $t->enum('estado_utilizacion', ['DISPONIBLE', 'SIN_PREPARAR', 'PREPARADA', 'EN_PRODUCCION', 'MIXTA', 'INACTIVA'])->default('DISPONIBLE');
            $t->enum('estado', ['ACTIVA', 'INACTIVA'])->default('ACTIVA');
            $t->timestamp('fecha_registro')->useCurrent();
            $t->unique(['lote_id', 'codigo']);
        });
        Schema::create('etapas_productivas', function (Blueprint $t) {
            $t->id();
            $t->string('nombre')->unique();
            $t->text('descripcion')->nullable();
            $t->unsignedInteger('orden');
            $t->unsignedInteger('duracion_estimada_dias')->nullable();
            $t->enum('estado', ['ACTIVA', 'INACTIVA'])->default('ACTIVA');
            $t->timestamp('fecha_registro')->useCurrent();
        });
        Schema::create('unidades_productivas', function (Blueprint $t) {
            $t->id();
            $t->foreignId('seccion_id')->constrained('secciones')->restrictOnDelete();
            $t->foreignId('etapa_actual_id')->constrained('etapas_productivas')->restrictOnDelete();
            $t->string('codigo');
            $t->decimal('area_sembrada_ha', 14, 4);
            $t->date('fecha_siembra');
            $t->text('observaciones')->nullable();
            $t->enum('estado', ['ACTIVA', 'FINALIZADA', 'INACTIVA'])->default('ACTIVA');
            $t->timestamp('fecha_registro')->useCurrent();
            $t->unique(['seccion_id', 'codigo']);
        });
        Schema::create('historial_etapas', function (Blueprint $t) {
            $t->id();
            $t->foreignId('unidad_productiva_id')->constrained('unidades_productivas')->restrictOnDelete();
            $t->foreignId('seccion_id')->constrained('secciones')->restrictOnDelete();
            $t->foreignId('etapa_id')->constrained('etapas_productivas')->restrictOnDelete();
            $t->date('fecha_inicio');
            $t->date('fecha_fin')->nullable();
            $t->text('observaciones')->nullable();
            $t->enum('estado_registro', ['ACTIVA', 'FINALIZADA'])->default('ACTIVA');
            $t->foreignId('registrado_por')->nullable()->constrained('usuarios')->nullOnDelete();
            $t->timestamp('fecha_registro')->useCurrent();
        });
    }

    public function down(): void
    {
        foreach (['historial_etapas', 'unidades_productivas', 'etapas_productivas', 'secciones', 'lotes', 'fincas', 'usuarios'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
