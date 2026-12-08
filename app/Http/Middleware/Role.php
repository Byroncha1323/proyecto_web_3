<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use Closure;
use Illuminate\Http\Request;

/**
 * Autoriza el acceso únicamente si el rol del usuario coincide con los roles permitidos (RBAC).
 */
class Role
{
    public function handle(Request $request, Closure $next, string ...$roles)
    {
        if (! in_array($request->user()?->rol, $roles, true)) {
            throw new ApiException(403, 'No tiene permisos para realizar esta operación.', 'FORBIDDEN');
        }

        return $next($request);
    }
}
