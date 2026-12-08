<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Controla el límite de solicitudes por minuto (IP en login, usuario autenticado en rutas de negocio).
 */
class ApiLimit
{
    public function handle(Request $request, Closure $next, string $scope = 'api')
    {
        $max = max(1, (int) config($scope === 'login' ? 'agro.auth_max_requests' : 'agro.max_requests'));
        $key = 'agro:'.$scope.':'.($request->user()?->id ?? $request->ip());
        if (RateLimiter::tooManyAttempts($key, $max)) {
            $code = $scope === 'login' ? 'AUTH_RATE_LIMIT_EXCEEDED' : 'RATE_LIMIT_EXCEEDED';

            return response()->json(['ok' => false, 'error' => ['code' => $code, 'message' => 'Límite de solicitudes excedido.']], 429)
                ->header('Retry-After', RateLimiter::availableIn($key))
                ->header('X-RateLimit-Limit', $max)->header('X-RateLimit-Remaining', 0);
        }
        RateLimiter::hit($key, max(1, config('agro.window')));

        return $next($request)->header('X-RateLimit-Limit', $max)->header('X-RateLimit-Remaining', max(0, $max - RateLimiter::attempts($key)));
    }
}
