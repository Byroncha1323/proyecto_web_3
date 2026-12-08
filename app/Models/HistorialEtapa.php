<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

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
