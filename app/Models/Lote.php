<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Representa una división física (lote) perteneciente a una finca (RF-02).
 */
class Lote extends Model
{
    protected $table = 'lotes';

    public $timestamps = false;

    protected $guarded = ['id'];

    public function finca()
    {
        return $this->belongsTo(Finca::class);
    }

    public function secciones()
    {
        return $this->hasMany(Seccion::class);
    }
}
