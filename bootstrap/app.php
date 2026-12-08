<?php

use App\Exceptions\ApiException;
use App\Http\Middleware\ApiLimit;
use App\Http\Middleware\AuthenticateToken;
use App\Http\Middleware\Role;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(web: __DIR__.'/../routes/web.php', api: __DIR__.'/../routes/api.php', commands: __DIR__.'/../routes/console.php', health: '/up')
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias(['token' => AuthenticateToken::class, 'role' => Role::class, 'api.limit' => ApiLimit::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(fn (Request $r) => $r->is('api/*') || $r->expectsJson());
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
