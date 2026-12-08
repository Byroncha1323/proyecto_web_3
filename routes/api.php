<?php

use App\Http\Controllers\AgricolaController;
use App\Http\Controllers\AuthController;
use Illuminate\Support\Facades\Route;

// Rutas públicas de salud y autenticación
Route::get('health', fn () => response()->json(['ok' => true, 'service' => 'API REST Control Agrícola de Piña', 'version' => '2.0.0', 'framework' => 'Laravel', 'timestamp' => now()->toISOString()]));
Route::post('auth/login', [AuthController::class, 'login'])->middleware('api.limit:login');

// Rutas protegidas por Sanctum, usuario activo y rate limiting
Route::middleware(['auth:sanctum', 'active.user', 'api.limit'])->group(function () {
    Route::post('auth/logout', [AuthController::class, 'logout']);
    Route::get('auth/me', [AuthController::class, 'me']);
    Route::get('auth/usuarios', [AuthController::class, 'users'])->middleware('role:ADMIN');
    Route::post('auth/register', [AuthController::class, 'register'])->middleware('role:ADMIN');
    // CRUD jerárquico (RF-01, RF-02, RF-03, RF-05) con autorización por rol
    foreach (['fincas', 'lotes', 'secciones', 'etapas-productivas'] as $resource) {
        $writers = in_array($resource, ['fincas', 'etapas-productivas']) ? 'role:ADMIN' : 'role:ADMIN,OPERADOR';
        Route::get($resource, [AgricolaController::class, 'index']);
        Route::post($resource, [AgricolaController::class, 'store'])->middleware($writers);
        Route::get($resource.'/{id}', [AgricolaController::class, 'show']);
        Route::match(['put', 'patch'], $resource.'/{id}', [AgricolaController::class, 'update'])->middleware($writers);
        Route::delete($resource.'/{id}', [AgricolaController::class, 'destroy'])->middleware('role:ADMIN');
    }
    // Consultas jerárquicas, áreas (RF-04), etapas, unidades productivas (RF-05) y reportes (RF-06)
    Route::get('fincas/{id}/lotes', [AgricolaController::class, 'children']);
    Route::post('fincas/{id}/lotes', [AgricolaController::class, 'storeLot'])->middleware('role:ADMIN,OPERADOR');
    Route::get('lotes/{id}/secciones', [AgricolaController::class, 'children']);
    Route::get('fincas/{id}/resumen', [AgricolaController::class, 'summary']);
    Route::get('lotes/{id}/resumen', [AgricolaController::class, 'summary']);
    Route::get('secciones/{id}/areas', [AgricolaController::class, 'areas']);
    Route::patch('secciones/{id}/areas', [AgricolaController::class, 'updateAreas'])->middleware('role:ADMIN,OPERADOR');
    Route::get('secciones/{id}/areas/{tipo}', [AgricolaController::class, 'area'])->whereIn('tipo', ['total', 'sin-preparar', 'preparada', 'sembrada', 'disponible']);
    Route::get('secciones/{id}/etapa-actual', [AgricolaController::class, 'sectionStage']);
    Route::get('secciones/{id}/historial-etapas', [AgricolaController::class, 'sectionHistory']);
    Route::get('etapas-productivas/{id}/secciones', [AgricolaController::class, 'stageSections']);
    Route::get('unidades-productivas', [AgricolaController::class, 'units']);
    Route::post('unidades-productivas', [AgricolaController::class, 'storeUnit'])->middleware('role:ADMIN,OPERADOR');
    Route::get('unidades-productivas/{id}', [AgricolaController::class, 'unit']);
    Route::get('unidades-productivas/{id}/etapa-actual', [AgricolaController::class, 'unit']);
    Route::get('unidades-productivas/{id}/historial', [AgricolaController::class, 'unitHistory']);
    Route::patch('unidades-productivas/{id}/etapa', [AgricolaController::class, 'changeStage'])->middleware('role:ADMIN,OPERADOR');
    Route::get('reportes/{report}', [AgricolaController::class, 'report'])->whereIn('report', ['resumen-general', 'areas-por-finca', 'areas-por-lote', 'areas-por-seccion', 'produccion-por-etapa']);
});
