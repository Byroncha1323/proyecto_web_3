<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Representa una finca dedicada a la producción de piña (RF-01).
 */
class Finca extends Model
{
    protected $table = 'fincas';

    public $timestamps = false;

    protected $guarded = ['id'];

    public function lotes()
    {
        return $this->hasMany(Lote::class);
    }
}
