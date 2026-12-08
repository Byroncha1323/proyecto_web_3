<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Subdivisión productiva sembrada dentro de una sección con su etapa vigente (RF-05).
 */
class UnidadProductiva extends Model
{
    protected $table = 'unidades_productivas';

    public $timestamps = false;

    protected $guarded = ['id'];

    public function seccion()
    {
        return $this->belongsTo(Seccion::class);
    }

    public function etapaActual()
    {
        return $this->belongsTo(EtapaProductiva::class, 'etapa_actual_id');
    }

    public function historial()
    {
        return $this->hasMany(HistorialEtapa::class, 'unidad_productiva_id');
    }
}
