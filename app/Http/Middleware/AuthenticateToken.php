<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use App\Models\Usuario;
use Closure;
use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Illuminate\Http\Request;

class AuthenticateToken
{
    public function handle(Request $request, Closure $next)
    {
        $token = $request->bearerToken();
        if (! $token) {
            throw new ApiException(401, 'Se requiere un token Bearer.', 'UNAUTHENTICATED');
        }
        try {
            $claims = JWT::decode($token, new Key(config('agro.jwt_secret'), 'HS256'));
            $user = Usuario::find($claims->sub);
        } catch (\Throwable $e) {
            throw new ApiException(401, 'Token inválido o vencido.', 'INVALID_TOKEN');
        }
        if (! $user || ! $user->activo) {
            throw new ApiException(401, 'Usuario inactivo o inexistente.', 'UNAUTHENTICATED');
        }
        $request->setUserResolver(fn () => $user);

        return $next($request);
    }
}
