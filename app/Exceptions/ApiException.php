<?php

namespace App\Exceptions;

use RuntimeException;

/**
 * Excepción de dominio para errores controlados de la API (400, 401, 403, 404, 409).
 */
class ApiException extends RuntimeException
{
    public function __construct(public int $status, string $message, public string $errorCode = 'VALIDATION_ERROR')
    {
        parent::__construct($message);
    }
}
