<?php

namespace App\Services;

use App\Exceptions\ApiException;
use Illuminate\Support\Facades\Validator;

/**
 * Utilidades compartidas de validación de entrada, identificadores, áreas y reglas de negocio.
 */
class Rules
{
    /**
     * Ejecuta las reglas de validación de Laravel sobre un arreglo de entrada.
     */
    public static function validate(array $data, array $rules): array
    {
        return Validator::make($data, $rules)->validate();
    }

    /**
     * Valida que el identificador sea un entero positivo estricto.
     */
    public static function id(mixed $value): int
    {
        if (is_bool($value) || ! is_scalar($value) || ! preg_match('/^[1-9][0-9]*$/', (string) $value)) {
            throw new ApiException(400, 'El identificador debe ser un entero positivo.', 'INVALID_ID');
        }

        return (int) $value;
    }

    /**
     * Valida y redondea a 4 decimales una superficie en hectáreas.
     */
    public static function area(mixed $value, bool $zero = false): float
    {
        if (is_bool($value) || ! is_numeric($value) || ! is_finite((float) $value) || ($zero ? $value < 0 : $value <= 0)) {
            throw new ApiException(400, 'El área debe ser numérica y '.($zero ? 'no negativa.' : 'mayor que cero.'));
        }
        $value = round((float) $value, 4);
        if (! $zero && $value <= 0) {
            throw new ApiException(400, 'El área debe ser al menos 0.0001 ha.');
        }

        return $value;
    }

    /**
     * Lanza una ApiException si la condición de negocio no se cumple.
     */
    public static function check(bool $condition, string $message, string $code = 'VALIDATION_ERROR', int $status = 400): void
    {
        if (! $condition) {
            throw new ApiException($status, $message, $code);
        }
    }
}
