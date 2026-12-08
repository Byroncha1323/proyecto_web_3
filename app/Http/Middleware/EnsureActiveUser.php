<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use Closure;
use Illuminate\Http\Request;

/**
 * Verifica que el usuario autenticado por Sanctum continúe activo en la base de datos.
 */
class EnsureActiveUser
{
    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();
        if (! $user || ! $user->activo) {
            throw new ApiException(401, 'Usuario inactivo o inexistente.', 'UNAUTHENTICATED');
        }

        return $next($request);
    }
}
