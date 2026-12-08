<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EtapaProductiva extends Model
{
    protected $table = 'etapas_productivas';

    public $timestamps = false;

    protected $guarded = ['id'];
}
