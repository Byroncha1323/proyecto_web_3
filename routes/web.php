<?php

use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->json(['ok' => true, 'service' => 'Piña Agro — API Laravel', 'health' => url('/api/health'), 'uso' => 'Abra la colección bruno y ejecute Login Admin con el entorno Local.']));
