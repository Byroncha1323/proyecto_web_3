<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\UnidadProductiva;
use Illuminate\Support\Facades\DB;

/**
 * Gestiona unidades productivas sembradas y transiciones atómicas de etapas con historial (RF-05).
 */
class UnidadService
{
    public function __construct(private AgricolaService $agro) {}

    public function format(UnidadProductiva $u): array
    {
        $s = $u->seccion;
        $l = $s->lote;
        $f = $l->finca;
        $e = $u->etapaActual;
        $result = $u->getAttributes();
        $result['area_sembrada_ha'] = round($u->area_sembrada_ha, 4);
        $result['etapa_actual'] = ['id' => $e->id, 'nombre' => $e->nombre, 'orden' => $e->orden, 'duracion_estimada_dias' => $e->duracion_estimada_dias, 'fecha_inicio_etapa' => $u->historial()->where('estado_registro', 'ACTIVA')->orderByDesc('id')->value('fecha_inicio')];
        $result['seccion'] = $s->only(['id', 'codigo', 'nombre', 'area_sembrada_ha', 'estado']);
        $result['lote'] = $l->only(['id', 'codigo', 'nombre', 'estado']);
        $result['finca'] = $f->only(['id', 'codigo', 'nombre', 'estado']);

        return $result;
    }

    public function find(mixed $id): UnidadProductiva
    {
        $unit = UnidadProductiva::with(['seccion.lote.finca', 'etapaActual'])->find(Rules::id($id));
        if (! $unit) {
            throw new ApiException(404, 'Unidad productiva inexistente.', 'UNIDAD_NOT_FOUND');
        }

        return $unit;
    }

    public function listing(array $filters)
    {
        $query = UnidadProductiva::with(['seccion.lote.finca', 'etapaActual'])->whereHas('seccion', fn ($s) => $s->where('estado', 'ACTIVA')->where('area_sembrada_ha', '>', 0)->whereHas('lote', fn ($l) => $l->where('estado', 'ACTIVO')->whereHas('finca', fn ($f) => $f->where('estado', 'ACTIVA'))));
        foreach (['seccionId' => 'seccion_id', 'etapaId' => 'etapa_actual_id'] as $key => $column) {
            if (isset($filters[$key])) {
                $query->where($column, Rules::id($filters[$key]));
            }
        }
        Rules::check(! isset($filters['estado']) || is_string($filters['estado']), 'Estado inválido.');
        $state = strtoupper($filters['estado'] ?? 'ACTIVA');
        Rules::check(in_array($state, ['ACTIVA', 'FINALIZADA', 'INACTIVA']), 'Estado inválido.');

        return $query->where('estado', $state)->orderBy('id')->get()->map(fn ($u) => $this->format($u));
    }

    /**
     * Registra una unidad productiva sobre área ya sembrada y crea su primer historial en transacción.
     */
    public function create(array $data, int $userId): array
    {
        return DB::transaction(function () use ($data, $userId) {
            $data['etapa_actual_id'] = $data['etapa_actual_id'] ?? $data['etapa_id'] ?? null;
            Rules::validate($data, ['seccion_id' => 'required', 'etapa_actual_id' => 'required', 'codigo' => 'required|string|max:255', 'area_sembrada_ha' => 'required', 'fecha_siembra' => 'required|date_format:Y-m-d', 'observaciones' => 'nullable|string']);
            $s = $this->agro->find('secciones', $data['seccion_id']);
            $e = $this->agro->find('etapas-productivas', $data['etapa_actual_id']);
            Rules::check($s->estado === 'ACTIVA' && $s->lote->estado === 'ACTIVO' && $s->lote->finca->estado === 'ACTIVA', 'La jerarquía está inactiva.', 'SECCION_INACTIVA');
            Rules::check($s->area_sembrada_ha > 0, 'La sección no tiene área sembrada.', 'SECCION_SIN_AREA_SEMBRADA');
            Rules::check($e->estado === 'ACTIVA', 'Etapa inactiva.', 'ETAPA_INACTIVA');
            $area = Rules::area($data['area_sembrada_ha']);
            $used = UnidadProductiva::where('seccion_id', $s->id)->where('estado', 'ACTIVA')->sum('area_sembrada_ha');
            Rules::check(round($used + $area, 4) <= round($s->area_sembrada_ha, 4), 'Supera el área sembrada disponible.', 'AREA_EXCEDIDA');
            $code = strtoupper(trim($data['codigo']));
            Rules::check($code !== '', 'Código requerido.');
            Rules::check(! UnidadProductiva::where('seccion_id', $s->id)->whereRaw('UPPER(codigo) = ?', [$code])->exists(), 'Código duplicado.', 'DUPLICATE_CODE', 409);
            $u = UnidadProductiva::create(['seccion_id' => $s->id, 'etapa_actual_id' => $e->id, 'codigo' => $code, 'area_sembrada_ha' => $area, 'fecha_siembra' => $data['fecha_siembra'], 'observaciones' => $data['observaciones'] ?? null, 'estado' => 'ACTIVA']);
            DB::table('historial_etapas')->insert(['unidad_productiva_id' => $u->id, 'seccion_id' => $s->id, 'etapa_id' => $e->id, 'fecha_inicio' => $data['fecha_siembra'], 'observaciones' => $data['observaciones'] ?? null, 'estado_registro' => 'ACTIVA', 'registrado_por' => $userId]);

            return $this->format($u->fresh());
        });
    }

    /**
     * Cambia la etapa vigente cerrando el historial anterior y abriendo el nuevo dentro de una transacción.
     */
    public function change(mixed $id, array $data, int $userId): array
    {
        return DB::transaction(function () use ($id, $data, $userId) {
            $u = $this->find($id);
            $s = $u->seccion;
            Rules::check($u->estado === 'ACTIVA' && $s->estado === 'ACTIVA' && $s->lote->estado === 'ACTIVO' && $s->lote->finca->estado === 'ACTIVA' && $s->area_sembrada_ha > 0, 'Unidad o jerarquía inactiva.', 'UNIDAD_INACTIVA');
            $e = $this->agro->find('etapas-productivas', $data['etapa_id'] ?? $data['etapa_actual_id'] ?? null);
            Rules::check($e->estado === 'ACTIVA', 'Etapa inactiva.', 'ETAPA_INACTIVA');
            Rules::check($e->id !== $u->etapa_actual_id, 'Ya se encuentra en esa etapa.', 'SAME_ETAPA');
            $date = $data['fecha_cambio'] ?? $data['fecha_inicio'] ?? now()->toDateString();
            Rules::validate(['fecha' => $date, 'observaciones' => $data['observaciones'] ?? null], ['fecha' => 'required|date_format:Y-m-d', 'observaciones' => 'nullable|string']);
            $current = $u->historial()->where('estado_registro', 'ACTIVA')->orderByDesc('id')->first();
            Rules::check(! $current || $date >= $current->fecha_inicio, 'El cambio precede al inicio de la etapa actual.', 'INVALID_DATE_RANGE');
            $u->historial()->where('estado_registro', 'ACTIVA')->update(['estado_registro' => 'FINALIZADA', 'fecha_fin' => $date]);
            DB::table('historial_etapas')->insert(['unidad_productiva_id' => $u->id, 'seccion_id' => $s->id, 'etapa_id' => $e->id, 'fecha_inicio' => $date, 'observaciones' => $data['observaciones'] ?? null, 'estado_registro' => 'ACTIVA', 'registrado_por' => $userId]);
            $u->update(['etapa_actual_id' => $e->id]);

            return $this->format($u->fresh());
        });
    }
}
