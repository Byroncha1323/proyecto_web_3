<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Catálogo de etapas productivas del cultivo de piña (RF-05).
 */
class EtapaProductiva extends Model
{
    protected $table = 'etapas_productivas';

    public $timestamps = false;

    protected $guarded = ['id'];
}
