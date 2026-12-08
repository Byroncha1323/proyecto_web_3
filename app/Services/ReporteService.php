<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

/**
 * Genera reportes consolidados de áreas y producción por etapa excluyendo jerarquías inactivas (RF-06).
 */
class ReporteService
{
    private function activeSections()
    {
        return DB::table('secciones as s')->join('lotes as l', 'l.id', '=', 's.lote_id')->join('fincas as f', 'f.id', '=', 'l.finca_id')->where('s.estado', 'ACTIVA')->where('l.estado', 'ACTIVO')->where('f.estado', 'ACTIVA');
    }

    private function sums(string $alias = 's'): string
    {
        return implode(', ', array_map(fn ($f) => "ROUND(COALESCE(SUM($alias.$f),0),4) AS $f", array_merge(['area_total_ha'], AgricolaService::AREAS)));
    }

    /**
     * Consolida hectáreas totales, sin preparar, preparadas, sembradas y disponibles.
     */
    public function general(): object
    {
        return $this->activeSections()->selectRaw('COUNT(*) AS cantidad_secciones, '.$this->sums())->first();
    }

    public function sections(array $filters)
    {
        $q = $this->activeSections();
        foreach (['fincaId' => 'f.id', 'loteId' => 'l.id'] as $key => $column) {
            if (isset($filters[$key])) {
                $q->where($column, Rules::id($filters[$key]));
            }
        }

        return $q->select('s.id as seccion_id', 's.codigo', 's.nombre', 'l.id as lote_id', 'f.id as finca_id', 's.area_total_ha', ...array_map(fn ($f) => 's.'.$f, AgricolaService::AREAS))->orderBy('f.id')->orderBy('l.id')->orderBy('s.id')->get();
    }

    public function lots(array $filters)
    {
        $q = DB::table('lotes as l')->join('fincas as f', 'f.id', '=', 'l.finca_id')->leftJoin('secciones as s', fn ($join) => $join->on('s.lote_id', '=', 'l.id')->where('s.estado', 'ACTIVA'))->where('l.estado', 'ACTIVO')->where('f.estado', 'ACTIVA');
        if (isset($filters['fincaId'])) {
            $q->where('f.id', Rules::id($filters['fincaId']));
        }

        return $q->select('l.id as lote_id', 'l.codigo', 'l.nombre', 'f.id as finca_id', 'l.area_total_ha')->selectRaw('COUNT(s.id) AS cantidad_secciones, ROUND(COALESCE(SUM(s.area_total_ha),0),4) AS area_en_secciones_ha, '.implode(', ', array_map(fn ($f) => "ROUND(COALESCE(SUM(s.$f),0),4) AS $f", AgricolaService::AREAS)))->groupBy('l.id', 'l.codigo', 'l.nombre', 'f.id', 'l.area_total_ha')->orderBy('f.id')->orderBy('l.id')->get();
    }

    public function farms(): array
    {
        $rows = DB::table('fincas as f')->leftJoin('lotes as l', fn ($j) => $j->on('l.finca_id', '=', 'f.id')->where('l.estado', 'ACTIVO'))->leftJoin('secciones as s', fn ($j) => $j->on('s.lote_id', '=', 'l.id')->where('s.estado', 'ACTIVA'))->where('f.estado', 'ACTIVA')->select('f.id as finca_id', 'f.codigo', 'f.nombre', 'f.area_total_ha')->selectRaw('COUNT(DISTINCT l.id) AS cantidad_lotes, COUNT(s.id) AS cantidad_secciones, ROUND(COALESCE(SUM(s.area_total_ha),0),4) AS area_en_secciones_ha, '.implode(', ', array_map(fn ($f) => "ROUND(COALESCE(SUM(s.$f),0),4) AS $f", AgricolaService::AREAS)))->groupBy('f.id', 'f.codigo', 'f.nombre', 'f.area_total_ha')->orderBy('f.id')->get();

        return ['fincas' => $rows, 'totales' => $this->general()];
    }

    /**
     * Consolida secciones distintas y área sembrada por etapa productiva activa.
     */
    public function stages(?int $farmId = null)
    {
        $q = $this->activeSections()->join('unidades_productivas as up', 'up.seccion_id', '=', 's.id')->join('etapas_productivas as ep', 'ep.id', '=', 'up.etapa_actual_id')->where('up.estado', 'ACTIVA')->where('s.area_sembrada_ha', '>', 0);
        if ($farmId) {
            $q->where('f.id', $farmId);
        }

        return $q->select('ep.id as etapa_id', 'ep.nombre as etapa')->selectRaw('COUNT(DISTINCT s.id) AS cantidad_secciones, COUNT(up.id) AS cantidad_unidades_productivas, ROUND(COALESCE(SUM(up.area_sembrada_ha),0),4) AS area_sembrada_ha')->groupBy('ep.id', 'ep.nombre', 'ep.orden')->orderBy('ep.orden')->get();
    }

    /**
     * Construye el resumen estructural y productivo de una finca o un lote.
     */
    public function summary(string $resource, int $id): array
    {
        $agro = app(AgricolaService::class);
        $row = $agro->find($resource, $id);
        $sections = $this->activeSections()->where($resource === 'fincas' ? 'f.id' : 'l.id', $id)->selectRaw('COUNT(*) AS cantidad_secciones, '.$this->sums())->first();
        $distribution = [];
        foreach (AgricolaService::AREAS as $field) {
            $distribution[substr($field, 5, -3)] = round($sections->$field, 4);
        }
        if ($resource === 'fincas') {
            $lots = DB::table('lotes')->where('finca_id', $id)->where('estado', 'ACTIVO');

            return ['finca' => $row, 'resumen_estructura' => ['total_lotes_activos' => (clone $lots)->count(), 'total_secciones_activas' => $sections->cantidad_secciones, 'area_total_finca_ha' => round($row->area_total_ha, 4), 'area_asignada_a_lotes_ha' => round($lots->sum('area_total_ha'), 4), 'area_asignada_a_secciones_ha' => round($sections->area_total_ha, 4)], 'distribucion_areas_ha' => $distribution, 'produccion_por_etapa' => $this->stages($id)];
        }

        return ['lote' => $row, 'resumen_estructura' => ['total_secciones_activas' => $sections->cantidad_secciones, 'area_total_lote_ha' => round($row->area_total_ha, 4), 'area_asignada_a_secciones_ha' => round($sections->area_total_ha, 4), 'area_sin_asignar_a_secciones_ha' => round($row->area_total_ha - $sections->area_total_ha, 4)], 'distribucion_areas_ha' => $distribution];
    }
}
