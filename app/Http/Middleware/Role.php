<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use Closure;
use Illuminate\Http\Request;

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
