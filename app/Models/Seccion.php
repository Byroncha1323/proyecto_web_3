<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Unidad básica de control productivo perteneciente a un lote (RF-03 y RF-04).
 */
class Seccion extends Model
{
    protected $table = 'secciones';

    public $timestamps = false;

    protected $guarded = ['id'];

    public function lote()
    {
        return $this->belongsTo(Lote::class);
    }

    public function unidades()
    {
        return $this->hasMany(UnidadProductiva::class);
    }
}
