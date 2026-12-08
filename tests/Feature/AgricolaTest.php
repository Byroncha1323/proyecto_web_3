<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AgricolaTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        config(['agro.max_requests' => 1000, 'agro.auth_max_requests' => 1000]);
    }

    private function login(string $role = 'admin'): string
    {
        $password = match ($role) {
            'admin' => 'Admin123!','operador' => 'Operador123!',default => 'Consulta123!'
        };

        return $this->postJson('/api/auth/login', ['email' => $role.'@pinaagro.cr', 'password' => $password])->assertOk()->json('data.token');
    }

    private function auth(string $role = 'admin'): static
    {
        return $this->withToken($this->login($role));
    }

    public function test_health_and_root_identify_laravel(): void
    {
        $this->getJson('/')->assertOk()->assertJsonPath('ok', true);
        $this->getJson('/api/health')->assertOk()->assertJsonPath('framework', 'Laravel');
    }

    public function test_missing_invalid_expired_and_inactive_tokens(): void
    {
        $this->getJson('/api/fincas')->assertUnauthorized()->assertJsonPath('error.code', 'UNAUTHENTICATED');
        $this->withToken('false')->getJson('/api/fincas')->assertUnauthorized()->assertJsonPath('error.code', 'INVALID_TOKEN');
        $token = $this->login();
        DB::table('personal_access_tokens')->update(['expires_at' => now()->subMinutes(5)]);
        $this->withToken($token)->getJson('/api/fincas')->assertUnauthorized()->assertJsonPath('error.code', 'INVALID_TOKEN');
        $activeToken = $this->login();
        $secondToken = $this->login();
        $this->withToken($activeToken)->postJson('/api/auth/logout')->assertOk();
        $this->withToken($activeToken)->getJson('/api/fincas')->assertUnauthorized();
        $this->withToken($secondToken)->getJson('/api/fincas')->assertOk();
        $token2 = $this->login();
        DB::table('usuarios')->where('id', 1)->update(['activo' => 0]);
        $this->withToken($token2)->getJson('/api/fincas')->assertUnauthorized();
    }

    public function test_three_roles_authenticate_and_profile_hides_hash(): void
    {
        foreach (['admin' => 'ADMIN', 'operador' => 'OPERADOR', 'consulta' => 'CONSULTA'] as $user => $role) {
            $this->auth($user)->getJson('/api/auth/me')->assertOk()->assertJsonPath('data.rol', $role)->assertJsonMissingPath('data.password_hash');
        }
        $this->postJson('/api/auth/login', ['email' => 'admin@pinaagro.cr', 'password' => 'wrong'])->assertUnauthorized();
    }

    public function test_permissions_and_user_registration(): void
    {
        $payload = ['codigo' => 'F-NEW', 'nombre' => 'Prueba', 'ubicacion' => 'Pital', 'area_total_ha' => 10];
        $this->auth('consulta')->getJson('/api/fincas')->assertOk();
        $this->postJson('/api/fincas', $payload)->assertForbidden();
        $this->auth('operador')->postJson('/api/fincas', $payload)->assertForbidden();
        $this->deleteJson('/api/lotes/1')->assertForbidden();
        $this->postJson('/api/auth/register', ['nombre' => 'No'])->assertForbidden();
        $this->auth()->postJson('/api/auth/register', ['nombre' => 'Usuario', 'email' => 'nuevo@example.com', 'password' => 'secret123', 'rol' => 'CONSULTA'])->assertCreated()->assertJsonMissingPath('data.password_hash');
        $this->postJson('/api/auth/register', ['nombre' => 'Usuario', 'email' => 'nuevo@example.com', 'password' => 'secret123'])->assertConflict();
        $this->getJson('/api/auth/usuarios')->assertOk()->assertJsonCount(4, 'data');
    }

    public function test_farm_crud_capacity_duplicates_and_soft_delete(): void
    {
        $this->auth()->getJson('/api/fincas')->assertJsonPath('total', 2);
        $payload = ['codigo' => 'new', 'nombre' => 'Nueva', 'ubicacion' => 'Pital', 'area_total_ha' => 10];
        $id = $this->postJson('/api/fincas', $payload)->assertCreated()->assertJsonPath('data.codigo', 'NEW')->json('data.id');
        $this->postJson('/api/fincas', $payload)->assertConflict();
        $this->patchJson('/api/fincas/1', ['area_total_ha' => 50])->assertStatus(400)->assertJsonPath('error.code', 'AREA_CONFLICT');
        $this->putJson('/api/fincas/'.$id, ['nombre' => 'Actualizada'])->assertOk()->assertJsonPath('data.nombre', 'Actualizada');
        $this->getJson('/api/fincas/1/lotes')->assertJsonPath('total', 2);
        $this->getJson('/api/fincas/1/resumen')->assertOk()->assertJsonPath('data.distribucion_areas_ha.sembrada', 18);
        $this->deleteJson('/api/fincas/'.$id)->assertOk()->assertJsonPath('data.estado', 'INACTIVA');
        $this->getJson('/api/fincas')->assertJsonPath('total', 2);
        $this->getJson('/api/fincas?incluirInactivas=true')->assertJsonPath('total', 3);
        $this->assertDatabaseHas('fincas', ['id' => $id, 'estado' => 'INACTIVA']);
    }

    public function test_lot_crud_and_parent_capacity(): void
    {
        $this->auth('operador');
        $p = ['codigo' => 'new', 'nombre' => 'Lote', 'area_total_ha' => 5];
        $id = $this->postJson('/api/fincas/1/lotes', $p)->assertCreated()->json('data.id');
        $this->postJson('/api/lotes', $p + ['finca_id' => 1])->assertConflict();
        $this->postJson('/api/lotes', ['finca_id' => 1, 'codigo' => 'EXCESS', 'nombre' => 'Grande', 'area_total_ha' => 100])->assertStatus(400)->assertJsonPath('error.code', 'AREA_CAPACITY_EXCEEDED');
        $this->patchJson('/api/lotes/1', ['area_total_ha' => 1])->assertStatus(400)->assertJsonPath('error.code', 'AREA_CONFLICT');
        $this->putJson('/api/lotes/'.$id, ['nombre' => 'Actualizado'])->assertOk();
        $this->getJson('/api/lotes?fincaId=1')->assertJsonPath('total', 3);
        $this->getJson('/api/lotes/1/secciones')->assertJsonPath('total', 2);
        $this->getJson('/api/lotes/1/resumen')->assertOk()->assertJsonPath('data.distribucion_areas_ha.sembrada', 8);
        $this->auth()->deleteJson('/api/lotes/'.$id)->assertOk()->assertJsonPath('data.estado', 'INACTIVO');
    }

    public function test_section_crud_distribution_and_unit_area_floor(): void
    {
        $this->auth();
        $id = $this->postJson('/api/secciones', ['lote_id' => 1, 'codigo' => 'NEW', 'nombre' => 'Nueva', 'area_total_ha' => 2])->assertCreated()->assertJsonPath('data.area_disponible_ha', 2)->json('data.id');
        $this->patchJson('/api/secciones/'.$id.'/areas', ['area_preparada_ha' => 3])->assertStatus(400)->assertJsonPath('error.code', 'AREA_DISTRIBUTION_EXCEEDED');
        $this->patchJson('/api/secciones/'.$id.'/areas', ['area_preparada_ha' => 1, 'area_disponible_ha' => 1])->assertOk()->assertJsonPath('data.estado_utilizacion', 'MIXTA');
        $this->patchJson('/api/secciones/1/areas', ['area_sembrada_ha' => 7])->assertStatus(400)->assertJsonPath('error.code', 'SEMBRADA_BELOW_UNIDADES');
        $this->patchJson('/api/secciones/1', ['area_sembrada_ha' => 7])->assertStatus(400);
        $this->getJson('/api/secciones/'.$id.'/areas')->assertOk()->assertJsonPath('data.suma_clasificada_ha', 2);
        foreach (['total', 'sin-preparar', 'preparada', 'sembrada', 'disponible'] as $type) {
            $this->getJson('/api/secciones/'.$id.'/areas/'.$type)->assertOk();
        }
        $this->getJson('/api/secciones?condicion=sembrada')->assertJsonPath('total', 2);
        $this->getJson('/api/secciones?loteId=1&fincaId=1')->assertJsonPath('total', 3);
        $this->deleteJson('/api/secciones/'.$id)->assertOk()->assertJsonPath('data.estado_utilizacion', 'INACTIVA');
        $this->getJson('/api/secciones/'.$id)->assertOk();
    }

    public function test_inactive_ancestors_reject_new_divisions_and_production(): void
    {
        $this->auth();
        DB::table('fincas')->where('id', 1)->update(['estado' => 'INACTIVA']);
        $this->postJson('/api/lotes', ['finca_id' => 1, 'codigo' => 'NO', 'nombre' => 'No', 'area_total_ha' => 1])->assertStatus(400);
        $this->postJson('/api/secciones', ['lote_id' => 1, 'codigo' => 'NO', 'nombre' => 'No', 'area_total_ha' => 1])->assertStatus(400);
        $this->getJson('/api/secciones/1/etapa-actual')->assertJsonPath('data.en_produccion', false);
        $this->getJson('/api/unidades-productivas')->assertJsonPath('total', 0);
        $this->patchJson('/api/unidades-productivas/1/etapa', ['etapa_id' => 4])->assertStatus(400);
    }

    public function test_unit_creation_and_stage_change_preserve_history(): void
    {
        $this->auth();
        $this->patchJson('/api/secciones/2/areas', ['area_preparada_ha' => 5, 'area_sembrada_ha' => 1])->assertOk();
        $payload = ['seccion_id' => 2, 'codigo' => 'NEW', 'area_sembrada_ha' => 1, 'etapa_actual_id' => 2, 'fecha_siembra' => '2026-11-01'];
        $id = $this->postJson('/api/unidades-productivas', $payload)->assertCreated()->json('data.id');
        $this->getJson('/api/unidades-productivas/'.$id.'/historial')->assertJsonPath('data.total_registros', 1);
        $this->patchJson('/api/unidades-productivas/'.$id.'/etapa', ['etapa_id' => 3, 'fecha_cambio' => '2026-11-15'])->assertOk()->assertJsonPath('data.etapa_actual.id', 3);
        $this->getJson('/api/unidades-productivas/'.$id.'/historial')->assertJsonPath('data.total_registros', 2)->assertJsonPath('data.historial.0.fecha_fin', '2026-11-15');
        $this->getJson('/api/secciones/2/historial-etapas')->assertJsonPath('data.total_registros', 2);
        $this->getJson('/api/unidades-productivas/'.$id.'/etapa-actual')->assertOk();
        $this->getJson('/api/etapas-productivas/3/secciones')->assertOk()->assertJsonPath('data.total_secciones', 2);
        $this->assertDatabaseCount('historial_etapas', 9);
    }

    public function test_rejected_stage_changes_leave_history_unchanged(): void
    {
        $this->auth();
        foreach ([['etapa_id' => 3], ['etapa_id' => 4, 'fecha_cambio' => '2026-01-01'], ['etapa_id' => 4, 'fecha_cambio' => '2026-02-30']] as $p) {
            $this->patchJson('/api/unidades-productivas/1/etapa', $p)->assertStatus(400);
        }
        $this->patchJson('/api/unidades-productivas/1/etapa', ['etapa_id' => 999])->assertNotFound();
        $this->assertDatabaseCount('historial_etapas', 7);
        $this->assertDatabaseHas('unidades_productivas', ['id' => 1, 'etapa_actual_id' => 3]);
        $this->assertDatabaseHas('historial_etapas', ['id' => 2, 'estado_registro' => 'ACTIVA', 'fecha_fin' => null]);
    }

    public function test_units_cannot_exceed_or_use_unplanted_area(): void
    {
        $this->auth();
        $p = ['seccion_id' => 2, 'codigo' => 'NO', 'area_sembrada_ha' => 1, 'etapa_id' => 2, 'fecha_siembra' => '2026-11-01'];
        $this->postJson('/api/unidades-productivas', $p)->assertStatus(400)->assertJsonPath('error.code', 'SECCION_SIN_AREA_SEMBRADA');
        $p['seccion_id'] = 1;
        $this->postJson('/api/unidades-productivas', $p)->assertStatus(400)->assertJsonPath('error.code', 'AREA_EXCEDIDA');
        $p['fecha_siembra'] = '2026-02-30';
        $this->postJson('/api/unidades-productivas', $p)->assertStatus(400);
    }

    public function test_catalog_crud_and_in_use_protection(): void
    {
        $this->auth();
        $p = ['nombre' => 'Nueva', 'orden' => 10, 'duracion_estimada_dias' => 5];
        $id = $this->postJson('/api/etapas-productivas', $p)->assertCreated()->json('data.id');
        $this->postJson('/api/etapas-productivas', $p)->assertConflict();
        $this->putJson('/api/etapas-productivas/'.$id, ['descripcion' => 'Detalle'])->assertOk();
        $this->deleteJson('/api/etapas-productivas/3')->assertConflict()->assertJsonPath('error.code', 'ETAPA_IN_USE');
        $this->patchJson('/api/etapas-productivas/3', ['estado' => 'INACTIVA'])->assertConflict();
        $this->deleteJson('/api/etapas-productivas/'.$id)->assertOk();
        $this->getJson('/api/etapas-productivas')->assertJsonPath('total', 9);
    }

    public function test_exact_reports_and_filters(): void
    {
        $this->auth('consulta');
        $this->getJson('/api/reportes/resumen-general')->assertExactJson(['ok' => true, 'data' => ['cantidad_secciones' => 4, 'area_total_ha' => 72, 'area_sin_preparar_ha' => 7, 'area_preparada_ha' => 9, 'area_sembrada_ha' => 18, 'area_disponible_ha' => 38]]);
        $this->getJson('/api/reportes/areas-por-finca')->assertJsonPath('data.fincas.0.cantidad_lotes', 2)->assertJsonPath('data.totales.area_sembrada_ha', 18);
        $this->getJson('/api/reportes/areas-por-lote?fincaId=1')->assertJsonPath('total', 2);
        $this->getJson('/api/reportes/areas-por-seccion?fincaId=1&loteId=1')->assertJsonPath('total', 2);
        $this->getJson('/api/reportes/produccion-por-etapa')->assertJsonPath('data.0.area_sembrada_ha', 5);
        DB::table('unidades_productivas')->where('id', 2)->update(['etapa_actual_id' => 3]);
        $this->getJson('/api/reportes/produccion-por-etapa')->assertJsonPath('data.0.cantidad_secciones', 1)->assertJsonPath('data.0.cantidad_unidades_productivas', 2)->assertJsonPath('data.0.area_sembrada_ha', 8);
    }

    public function test_reports_exclude_inactive_hierarchy_and_include_empty_farms(): void
    {
        $this->auth();
        DB::table('lotes')->where('id', 1)->update(['estado' => 'INACTIVO']);
        $this->getJson('/api/reportes/resumen-general')->assertJsonPath('data.area_sembrada_ha', 10);
        $this->getJson('/api/reportes/produccion-por-etapa')->assertJsonCount(1, 'data');
        DB::table('fincas')->where('id', 1)->update(['estado' => 'INACTIVA']);
        $this->getJson('/api/reportes/resumen-general')->assertJsonPath('data.area_sembrada_ha', 0);
        $id = $this->postJson('/api/fincas', ['codigo' => 'EMPTY', 'nombre' => 'Vacía', 'ubicacion' => 'Pital', 'area_total_ha' => 1])->assertCreated()->json('data.id');
        $this->getJson('/api/reportes/areas-por-finca')->assertJsonPath('data.fincas.1.finca_id', $id)->assertJsonPath('data.fincas.1.cantidad_secciones', 0);
    }

    public function test_identifiers_states_and_non_numeric_areas(): void
    {
        $this->auth();
        foreach (['/api/lotes/abc', '/api/reportes/areas-por-lote?fincaId=abc', '/api/reportes/areas-por-seccion?loteId=-1', '/api/secciones?condicion=wrong', '/api/fincas?estado=wrong'] as $path) {
            $this->getJson($path)->assertStatus(400);
        }
        foreach ([true, -1, 0, 'abc'] as $area) {
            $this->postJson('/api/fincas', ['codigo' => 'INVALID', 'nombre' => 'Error', 'ubicacion' => 'Pital', 'area_total_ha' => $area])->assertStatus(400);
        }
        $this->getJson('/api/fincas/999')->assertNotFound();
        $this->getJson('/api/unknown')->assertNotFound()->assertJsonPath('error.code', 'ENDPOINT_NOT_FOUND');
    }

    public function test_api_and_login_rate_limits(): void
    {
        $this->auth('consulta');
        config(['agro.max_requests' => 2]);
        $this->getJson('/api/fincas')->assertOk();
        $this->getJson('/api/fincas')->assertOk();
        $this->getJson('/api/fincas')->assertStatus(429)->assertHeader('Retry-After')->assertJsonPath('error.code', 'RATE_LIMIT_EXCEEDED');
        config(['agro.auth_max_requests' => 1]);
        $this->postJson('/api/auth/login', ['email' => 'bad@example.com', 'password' => 'wrong'])->assertStatus(401);
        $this->postJson('/api/auth/login', ['email' => 'bad@example.com', 'password' => 'wrong'])->assertStatus(429)->assertHeader('Retry-After')->assertJsonPath('error.code', 'AUTH_RATE_LIMIT_EXCEEDED');
    }

    public function test_seed_is_repeatable_without_resetting_changes(): void
    {
        DB::table('fincas')->where('id', 1)->update(['nombre' => 'Personalizada']);
        $this->seed();
        $this->assertDatabaseCount('fincas', 2);
        $this->assertDatabaseCount('usuarios', 3);
        $this->assertDatabaseHas('fincas', ['id' => 1, 'nombre' => 'Personalizada']);
    }

    public function test_database_failure_rolls_back_stage_and_history_together(): void
    {
        $this->auth();
        DB::unprepared("CREATE TRIGGER reject_history BEFORE INSERT ON historial_etapas BEGIN SELECT RAISE(ABORT, 'simulated storage failure'); END");
        $this->patchJson('/api/unidades-productivas/1/etapa', ['etapa_id' => 4, 'fecha_cambio' => '2026-12-01'])->assertStatus(500);
        $this->assertDatabaseHas('unidades_productivas', ['id' => 1, 'etapa_actual_id' => 3]);
        $this->assertDatabaseHas('historial_etapas', ['id' => 2, 'estado_registro' => 'ACTIVA', 'fecha_fin' => null]);
        $this->assertDatabaseCount('historial_etapas', 7);
    }

    public function test_fractional_hectares_are_reported_at_four_decimal_precision(): void
    {
        $this->auth();
        $farm = $this->postJson('/api/fincas', ['codigo' => 'DEC', 'nombre' => 'Decimales', 'ubicacion' => 'Pital', 'area_total_ha' => 1])->assertCreated()->json('data.id');
        $lot = $this->postJson('/api/lotes', ['finca_id' => $farm, 'codigo' => 'DEC', 'nombre' => 'Decimales', 'area_total_ha' => 0.3])->assertCreated()->json('data.id');
        foreach ([0.1, 0.2] as $index => $area) {
            $this->postJson('/api/secciones', ['lote_id' => $lot, 'codigo' => 'DEC-'.$index, 'nombre' => 'Decimal', 'area_total_ha' => $area])->assertCreated();
        }
        $this->getJson('/api/reportes/areas-por-lote?fincaId='.$farm)->assertJsonPath('data.0.area_disponible_ha', 0.3);
        $this->getJson('/api/reportes/areas-por-finca')->assertJsonPath('data.fincas.2.area_disponible_ha', 0.3);
    }
}
