<?php

use App\Exceptions\ApiException;
use App\Http\Middleware\ApiLimit;
use App\Http\Middleware\EnsureActiveUser;
use App\Http\Middleware\Role;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(web: __DIR__.'/../routes/web.php', api: __DIR__.'/../routes/api.php', commands: __DIR__.'/../routes/console.php', health: '/up')
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias(['active.user' => EnsureActiveUser::class, 'role' => Role::class, 'api.limit' => ApiLimit::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(fn (Request $r) => $r->is('api/*') || $r->expectsJson());
        $exceptions->render(function (AuthenticationException $e, Request $r) {
            if ($r->is('api/*') || $r->expectsJson()) {
                $hasToken = (bool) $r->bearerToken();

                return response()->json(['ok' => false, 'error' => ['code' => $hasToken ? 'INVALID_TOKEN' : 'UNAUTHENTICATED', 'message' => $hasToken ? 'Token inválido o vencido.' : 'Se requiere un token Bearer.']], 401);
            }
        });
        $exceptions->render(function (ApiException $e) {
            return response()->json(['ok' => false, 'error' => ['code' => $e->errorCode, 'message' => $e->getMessage()]], $e->status);
        });
        $exceptions->render(function (ValidationException $e) {
            return response()->json(['ok' => false, 'error' => ['code' => 'VALIDATION_ERROR', 'message' => $e->validator->errors()->first(), 'details' => $e->errors()]], 400);
        });
        $exceptions->render(function (HttpExceptionInterface $e, Request $r) {
            if ($r->is('api/*')) {
                return response()->json(['ok' => false, 'error' => ['code' => $e->getStatusCode() === 404 ? 'ENDPOINT_NOT_FOUND' : 'HTTP_ERROR', 'message' => $e->getMessage() ?: 'Solicitud inválida.']], $e->getStatusCode());
            }
        });
    })->create();
