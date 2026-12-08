<?php

namespace App\Services;

use App\Exceptions\ApiException;
use Illuminate\Support\Facades\Validator;

class Rules
{
    public static function validate(array $data, array $rules): array
    {
        return Validator::make($data, $rules)->validate();
    }

    public static function id(mixed $value): int
    {
        if (is_bool($value) || ! is_scalar($value) || ! preg_match('/^[1-9][0-9]*$/', (string) $value)) {
            throw new ApiException(400, 'El identificador debe ser un entero positivo.', 'INVALID_ID');
        }

        return (int) $value;
    }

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

    public static function check(bool $condition, string $message, string $code = 'VALIDATION_ERROR', int $status = 400): void
    {
        if (! $condition) {
            throw new ApiException($status, $message, $code);
        }
    }
}
