<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Registro histórico cronológico de las etapas cursadas por una unidad productiva (RF-05).
 */
class HistorialEtapa extends Model
{
    protected $table = 'historial_etapas';

    public $timestamps = false;

    protected $guarded = ['id'];

    public function etapa()
    {
        return $this->belongsTo(EtapaProductiva::class, 'etapa_id');
    }
}
