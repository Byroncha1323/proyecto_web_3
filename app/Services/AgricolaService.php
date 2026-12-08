<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\EtapaProductiva;
use App\Models\Finca;
use App\Models\Lote;
use App\Models\Seccion;
use Illuminate\Support\Facades\DB;

/**
 * Servicio de dominio para la jerarquía agrícola (RF-01 a RF-04) y catálogo de etapas (RF-05).
 */
class AgricolaService
{
    public const MODELS = ['fincas' => Finca::class, 'lotes' => Lote::class, 'secciones' => Seccion::class, 'etapas-productivas' => EtapaProductiva::class];

    public const AREAS = ['area_sin_preparar_ha', 'area_preparada_ha', 'area_sembrada_ha', 'area_disponible_ha'];

    /**
     * Busca un recurso por ID validado y lanza 404 con código específico si no existe.
     */
    public function find(string $resource, mixed $id)
    {
        $model = self::MODELS[$resource];
        $row = $model::find(Rules::id($id));
        if (! $row) {
            throw new ApiException(404, 'No se encontró el recurso solicitado.', match ($resource) {
                'fincas' => 'FINCA_NOT_FOUND','lotes' => 'LOTE_NOT_FOUND','secciones' => 'SECCION_NOT_FOUND',default => 'ETAPA_NOT_FOUND'
            });
        }

        return $row;
    }

    /**
     * Lista recursos aplicando filtros de estado, jerarquía y condición productiva.
     */
    public function listing(string $resource, array $filters)
    {
        $model = self::MODELS[$resource];
        $query = $model::query();
        $active = $resource === 'lotes' ? 'ACTIVO' : 'ACTIVA';
        $inactive = $resource === 'lotes' ? 'INACTIVO' : 'INACTIVA';
        if (! empty($filters['estado'])) {
            Rules::check(is_string($filters['estado']), 'Estado inválido.');
            $state = strtoupper($filters['estado']);
            Rules::check(in_array($state, [$active, $inactive]), 'Estado inválido.');
            $query->where('estado', $state);
        } elseif (! filter_var($filters['incluirInactivas'] ?? $filters['incluirInactivos'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
            $query->where('estado', $active);
        }
        foreach (['fincaId' => 'finca_id', 'loteId' => 'lote_id'] as $filter => $column) {
            if (! isset($filters[$filter]) || $filters[$filter] === '') {
                continue;
            }
            $id = Rules::id($filters[$filter]);
            if ($resource === 'secciones' && $filter === 'fincaId') {
                $query->whereHas('lote', fn ($q) => $q->where('finca_id', $id));
            } elseif (($resource === 'lotes' && $filter === 'fincaId') || ($resource === 'secciones' && $filter === 'loteId')) {
                $query->where($column, $id);
            }
        }
        if ($resource === 'secciones' && isset($filters['condicion'])) {
            Rules::check(is_string($filters['condicion']), 'Condición inválida.');
            $condition = strtolower(trim($filters['condicion']));
            Rules::check(in_array($condition, ['sin_preparar', 'preparada', 'sembrada', 'disponible', 'en_produccion']), 'Condición inválida.');
            $query->where('area_'.($condition === 'en_produccion' ? 'sembrada' : $condition).'_ha', '>', 0);
            if ($condition === 'en_produccion') {
                $query->where('estado', 'ACTIVA')->whereHas('lote', fn ($q) => $q->where('estado', 'ACTIVO')->whereHas('finca', fn ($f) => $f->where('estado', 'ACTIVA')));
            }
        }

        return $resource === 'etapas-productivas' ? $query->orderBy('orden')->orderBy('id')->get() : $query->orderBy('id')->get();
    }

    /**
     * Crea o actualiza un recurso validando jerarquía activa, capacidad disponible y unicidad de código/nombre.
     */
    public function save(string $resource, array $payload, mixed $id = null)
    {
        return DB::transaction(function () use ($resource, $payload, $id) {
            $current = $id ? $this->find($resource, $id) : null;
            $data = array_merge($current?->getAttributes() ?? [], $payload);
            $active = $resource === 'lotes' ? 'ACTIVO' : 'ACTIVA';
            $inactive = $resource === 'lotes' ? 'INACTIVO' : 'INACTIVA';
            Rules::check(! array_key_exists('estado', $data) || is_string($data['estado']), 'Estado inválido.');
            $data['estado'] = strtoupper($data['estado'] ?? $active);
            Rules::check(in_array($data['estado'], [$active, $inactive]), 'Estado inválido.');
            $rules = ['nombre' => 'required|string|max:255'];
            if ($resource !== 'etapas-productivas') {
                $rules += ['codigo' => 'required|string|max:255', 'area_total_ha' => 'required'];
            }
            if ($resource === 'fincas') {
                $rules['ubicacion'] = 'required|string|max:255';
            }
            if ($resource === 'lotes') {
                $rules['finca_id'] = 'required';
            }
            if ($resource === 'secciones') {
                $rules['lote_id'] = 'required';
            }
            if ($resource === 'etapas-productivas') {
                $rules += ['descripcion' => 'nullable|string', 'orden' => 'required|integer|min:1', 'duracion_estimada_dias' => 'nullable|integer|min:1'];
            }
            Rules::validate($data, $rules);
            $fields = $resource === 'etapas-productivas' ? ['nombre', 'descripcion', 'orden', 'duracion_estimada_dias', 'estado'] : ['codigo', 'nombre', 'area_total_ha', 'estado'];
            if ($resource !== 'etapas-productivas') {
                $data['codigo'] = strtoupper(trim($data['codigo']));
                Rules::check($data['codigo'] !== '', 'Código requerido.');
                $data['area_total_ha'] = Rules::area($data['area_total_ha']);
            }
            $data['nombre'] = trim($data['nombre']);
            Rules::check($data['nombre'] !== '', 'Nombre requerido.');
            if ($resource === 'fincas') {
                $fields[] = 'ubicacion';
            }
            if ($resource === 'lotes' || $resource === 'secciones') {
                $parentResource = $resource === 'lotes' ? 'fincas' : 'lotes';
                $parentKey = $resource === 'lotes' ? 'finca_id' : 'lote_id';
                $fields[] = $parentKey;
                $data[$parentKey] = Rules::id($data[$parentKey]);
                $parent = $this->find($parentResource, $data[$parentKey]);
                if (! $current || $data['estado'] === $active) {
                    Rules::check($parent->estado === ($resource === 'lotes' ? 'ACTIVA' : 'ACTIVO') && ($resource !== 'secciones' || $parent->finca->estado === 'ACTIVA'), 'El padre o su finca está inactivo.', $resource === 'lotes' ? 'FINCA_INACTIVE' : 'LOTE_INACTIVE');
                }
                if ($data['estado'] === $active) {
                    $model = self::MODELS[$resource];
                    $used = $model::where($parentKey, $data[$parentKey])->where('estado', $active)->when($id, fn ($q) => $q->where('id', '!=', $id))->sum('area_total_ha');
                    Rules::check(round($used + $data['area_total_ha'], 4) <= round($parent->area_total_ha, 4), 'El área supera la capacidad disponible del padre.', 'AREA_CAPACITY_EXCEEDED');
                }
            }
            $model = self::MODELS[$resource];
            $unique = $model::query()->when($id, fn ($q) => $q->where('id', '!=', $id));
            if ($resource === 'etapas-productivas') {
                $unique->whereRaw('LOWER(nombre) = ?', [mb_strtolower($data['nombre'])]);
            } else {
                $unique->whereRaw('UPPER(codigo) = ?', [$data['codigo']]);
            }
            if (isset($parentKey)) {
                $unique->where($parentKey, $data[$parentKey]);
            }
            Rules::check(! $unique->exists(), 'Código o nombre duplicado.', $resource === 'etapas-productivas' ? 'DUPLICATE_NAME' : 'DUPLICATE_CODE', 409);
            if ($current && in_array($resource, ['fincas', 'lotes'])) {
                $child = $resource === 'fincas' ? Lote::class : Seccion::class;
                $key = $resource === 'fincas' ? 'finca_id' : 'lote_id';
                $used = $child::where($key, $id)->where('estado', $resource === 'fincas' ? 'ACTIVO' : 'ACTIVA')->sum('area_total_ha');
                Rules::check(round($data['area_total_ha'], 4) >= round($used, 4), 'El área no puede ser menor que la de sus divisiones activas.', 'AREA_CONFLICT');
            }
            if ($resource === 'secciones') {
                $hasAreas = count(array_intersect(array_keys($payload), self::AREAS)) > 0;
                foreach (self::AREAS as $field) {
                    $data[$field] = Rules::area($data[$field] ?? (! $current && ! $hasAreas && $field === 'area_disponible_ha' ? $data['area_total_ha'] : 0), true);
                }
                Rules::check(round(array_sum(array_intersect_key($data, array_flip(self::AREAS))), 4) <= $data['area_total_ha'], 'La distribución supera el área total.', 'AREA_DISTRIBUTION_EXCEEDED');
                $occupied = $current ? DB::table('unidades_productivas')->where('seccion_id', $id)->where('estado', 'ACTIVA')->sum('area_sembrada_ha') : 0;
                Rules::check(round($data['area_sembrada_ha'], 4) >= round($occupied, 4), 'La siembra no puede ser menor al área de las unidades activas.', 'SEMBRADA_BELOW_UNIDADES');
                $states = [];
                foreach (array_combine(self::AREAS, ['SIN_PREPARAR', 'PREPARADA', 'EN_PRODUCCION', 'DISPONIBLE']) as $field => $state) {
                    if ($data[$field] > 0) {
                        $states[] = $state;
                    }
                }
                $data['estado_utilizacion'] = $data['estado'] === 'INACTIVA' ? 'INACTIVA' : (count($states) > 1 ? 'MIXTA' : ($states[0] ?? 'DISPONIBLE'));
                $fields = array_merge($fields, self::AREAS, ['estado_utilizacion']);
            }
            if ($resource === 'etapas-productivas' && $current && $data['estado'] === 'INACTIVA') {
                Rules::check(! DB::table('unidades_productivas')->where('etapa_actual_id', $id)->where('estado', 'ACTIVA')->exists(), 'La etapa tiene unidades activas.', 'ETAPA_IN_USE', 409);
            }
            $values = array_intersect_key($data, array_flip($fields));
            if ($current) {
                $current->update($values);

                return $current->fresh();
            }

            return $model::create($values)->fresh();
        });
    }

    /**
     * Realiza el borrado lógico cambiando el estado a INACTIVO/INACTIVA sin perder historial.
     */
    public function deactivate(string $resource, mixed $id)
    {
        $this->find($resource, $id);

        return $this->save($resource, ['estado' => $resource === 'lotes' ? 'INACTIVO' : 'INACTIVA'], $id);
    }

    /**
     * Devuelve la distribución de áreas en hectáreas y el remanente sin clasificar de una sección.
     */
    public function areas(mixed $id): array
    {
        $s = $this->find('secciones', $id);
        $distribution = [];
        foreach (self::AREAS as $field) {
            $distribution[substr($field, 5, -3)] = round($s->$field, 4);
        }
        $sum = round(array_sum($distribution), 4);

        return ['seccion_id' => $s->id, 'codigo' => $s->codigo, 'nombre' => $s->nombre, 'estado_utilizacion' => $s->estado_utilizacion, 'area_total_ha' => round($s->area_total_ha, 4), 'distribucion_ha' => $distribution, 'suma_clasificada_ha' => $sum, 'area_sin_clasificar_ha' => round($s->area_total_ha - $sum, 4)];
    }

    public function sectionStage(mixed $id): array
    {
        $s = $this->find('secciones', $id);
        $active = $s->estado === 'ACTIVA' && $s->lote->estado === 'ACTIVO' && $s->lote->finca->estado === 'ACTIVA';
        $units = $active ? DB::table('unidades_productivas as up')->join('etapas_productivas as ep', 'ep.id', '=', 'up.etapa_actual_id')->where('up.seccion_id', $s->id)->where('up.estado', 'ACTIVA')->select('up.*', 'ep.nombre as etapa_nombre', 'ep.orden as etapa_orden')->orderBy('up.id')->get() : collect();

        return ['seccion_id' => $s->id, 'codigo' => $s->codigo, 'en_produccion' => $active && $s->area_sembrada_ha > 0, 'area_sembrada_ha' => round($s->area_sembrada_ha, 4), 'unidades_activas' => $units];
    }

    public function history(string $column, int $id)
    {
        return DB::table('historial_etapas as h')->join('etapas_productivas as e', 'e.id', '=', 'h.etapa_id')->join('unidades_productivas as up', 'up.id', '=', 'h.unidad_productiva_id')->leftJoin('usuarios as u', 'u.id', '=', 'h.registrado_por')
            ->where('h.'.$column, $id)->select('h.*', 'e.nombre as etapa_nombre', 'e.orden as etapa_orden', 'up.codigo as unidad_codigo', 'u.nombre as registrado_por_nombre')->orderBy('h.fecha_inicio')->orderBy('h.id')->get();
    }
}
