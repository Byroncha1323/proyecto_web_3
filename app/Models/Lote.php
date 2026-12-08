<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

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
