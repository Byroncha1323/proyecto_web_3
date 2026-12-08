<?php

namespace App\Http\Controllers;

use App\Services\AgricolaService;
use App\Services\ReporteService;
use App\Services\Rules;
use App\Services\UnidadService;
use Illuminate\Http\Request;

/**
 * Controlador REST unificado para fincas, lotes, secciones, áreas, etapas, unidades y reportes (RF-01 a RF-06).
 */
class AgricolaController extends Controller
{
    public function __construct(private AgricolaService $agro, private UnidadService $units, private ReporteService $reports) {}

    private function resource(Request $r): string
    {
        return $r->segment(2);
    }

    /**
     * Estandariza la respuesta JSON exitosa con metadatos de lista y mensaje en mutaciones.
     */
    private function ok($data, int $status = 200, bool $list = false)
    {
        return response()->json(['ok' => true, ...(! request()->isMethod('GET') ? ['message' => 'Operación realizada correctamente.'] : []), ...($list ? ['total' => count($data)] : []), 'data' => $data], $status);
    }

    public function index(Request $r)
    {
        return $this->ok($this->agro->listing($this->resource($r), $r->query()), list: true);
    }

    public function show(Request $r, string $id)
    {
        return $this->ok($this->agro->find($this->resource($r), $id));
    }

    public function store(Request $r)
    {
        return $this->ok($this->agro->save($this->resource($r), $r->all()), 201);
    }

    public function update(Request $r, string $id)
    {
        return $this->ok($this->agro->save($this->resource($r), $r->all(), $id));
    }

    public function destroy(Request $r, string $id)
    {
        return $this->ok($this->agro->deactivate($this->resource($r), $id));
    }

    public function summary(Request $r, string $id)
    {
        return $this->ok($this->reports->summary($this->resource($r), Rules::id($id)));
    }

    public function children(Request $r, string $id)
    {
        $resource = $this->resource($r);
        $this->agro->find($resource, $id);
        $data = $this->agro->listing($resource === 'fincas' ? 'lotes' : 'secciones', array_merge($r->query(), [$resource === 'fincas' ? 'fincaId' : 'loteId' => $id]));

        return $this->ok($data, list: true);
    }

    public function storeLot(Request $r, string $id)
    {
        return $this->ok($this->agro->save('lotes', array_merge($r->all(), ['finca_id' => Rules::id($id)])), 201);
    }

    public function areas(Request $r, string $id)
    {
        return $this->ok($this->agro->areas($id));
    }

    /**
     * Redistribuye las cuatro categorías de área de una sección sin duplicar superficies (RF-04).
     */
    public function updateAreas(Request $r, string $id)
    {
        $this->agro->save('secciones', array_intersect_key($r->all(), array_flip(AgricolaService::AREAS)), $id);

        return $this->ok($this->agro->areas($id));
    }

    public function area(Request $r, string $id, string $tipo)
    {
        $areas = $this->agro->areas($id);
        $key = str_replace('-', '_', $tipo);

        return $this->ok(['seccion_id' => $areas['seccion_id'], 'codigo' => $areas['codigo'], 'tipo' => $key, 'area_'.$key.'_ha' => $tipo === 'total' ? $areas['area_total_ha'] : $areas['distribucion_ha'][$key]]);
    }

    public function sectionStage(Request $r, string $id)
    {
        return $this->ok($this->agro->sectionStage($id));
    }

    public function sectionHistory(Request $r, string $id)
    {
        $s = $this->agro->find('secciones', $id);
        $history = $this->agro->history('seccion_id', $s->id);

        return $this->ok(['seccion_id' => $s->id, 'codigo' => $s->codigo, 'total_registros' => $history->count(), 'historial' => $history]);
    }

    public function units(Request $r)
    {
        return $this->ok($this->units->listing($r->query()), list: true);
    }

    public function unit(Request $r, string $id)
    {
        return $this->ok($this->units->format($this->units->find($id)));
    }

    public function storeUnit(Request $r)
    {
        return $this->ok($this->units->create($r->all(), $r->user()->id), 201);
    }

    public function changeStage(Request $r, string $id)
    {
        return $this->ok($this->units->change($id, $r->all(), $r->user()->id));
    }

    public function unitHistory(Request $r, string $id)
    {
        $u = $this->units->format($this->units->find($id));
        $h = $this->agro->history('unidad_productiva_id', (int) $id);

        return $this->ok(['unidad_productiva' => $u, 'etapa_actual' => $u['etapa_actual'], 'total_registros' => $h->count(), 'historial' => $h]);
    }

    public function stageSections(Request $r, string $id)
    {
        $stage = $this->agro->find('etapas-productivas', $id);
        $units = $this->units->listing(['etapaId' => $id]);
        $sections = $units->groupBy('seccion_id')->map(function ($rows) {
            $u = $rows->first();
            $s = $this->agro->find('secciones', $u['seccion_id']);

            return ['seccion_id' => $s->id, 'seccion_codigo' => $s->codigo, 'seccion_nombre' => $s->nombre, 'seccion_area_total_ha' => round($s->area_total_ha, 4), 'seccion_area_sembrada_ha' => round($s->area_sembrada_ha, 4), 'seccion_estado_utilizacion' => $s->estado_utilizacion, 'lote' => $u['lote'], 'finca' => $u['finca'], 'area_en_etapa_ha' => round($rows->sum('area_sembrada_ha'), 4), 'unidades_productivas' => $rows->values()];
        })->values();

        return $this->ok(['etapa' => $stage, 'total_secciones' => $sections->count(), 'total_unidades_productivas' => $units->count(), 'area_total_etapa_ha' => round($units->sum('area_sembrada_ha'), 4), 'secciones' => $sections]);
    }

    /**
     * Ejecuta el reporte consolidado solicitado (RF-06).
     */
    public function report(Request $r, string $report)
    {
        $data = match ($report) {
            'resumen-general' => $this->reports->general(),'areas-por-finca' => $this->reports->farms(),'areas-por-lote' => $this->reports->lots($r->query()),'areas-por-seccion' => $this->reports->sections($r->query()),'produccion-por-etapa' => $this->reports->stages()
        };

        return $this->ok($data, list: in_array($report, ['areas-por-lote', 'areas-por-seccion']));
    }
}
