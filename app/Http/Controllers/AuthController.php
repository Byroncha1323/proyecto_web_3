<?php

namespace App\Http\Controllers;

use App\Models\Usuario;
use App\Services\Rules;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

/**
 * Gestiona autenticación con Laravel Sanctum, cierre de sesión, perfil y registro de usuarios.
 */
class AuthController extends Controller
{
    /**
     * Valida credenciales y emite un token personal de Sanctum con vigencia configurable.
     */
    public function login(Request $r)
    {
        $data = Rules::validate($r->all(), ['email' => 'required|string|email', 'password' => 'required|string']);
        $user = Usuario::whereRaw('LOWER(email) = ?', [strtolower($data['email'])])->first();
        Rules::check($user && $user->activo && Hash::check($data['password'], $user->password_hash), 'Credenciales inválidas.', 'INVALID_CREDENTIALS', 401);
        $ttl = (int) config('agro.token_ttl', 480);
        $token = $user->createToken('api-token', ['*'], now()->addMinutes($ttl))->plainTextToken;

        return response()->json(['ok' => true, 'message' => 'Autenticación exitosa.', 'data' => ['token' => $token, 'tokenType' => 'Bearer', 'expiresIn' => $ttl.'m', 'usuario' => $user]]);
    }

    /**
     * Revoca únicamente el token Bearer actual utilizado en la solicitud.
     */
    public function logout(Request $r)
    {
        $r->user()->currentAccessToken()?->delete();

        return response()->json(['ok' => true, 'message' => 'Sesión cerrada correctamente.']);
    }

    /**
     * Registra un nuevo usuario (operación restringida al rol ADMIN).
     */
    public function register(Request $r)
    {
        $data = Rules::validate($r->all(), ['nombre' => 'required|string|max:255', 'email' => 'required|email|max:255', 'password' => 'required|string|min:6', 'rol' => 'sometimes|in:ADMIN,OPERADOR,CONSULTA']);
        $data['email'] = strtolower($data['email']);
        Rules::check(! Usuario::whereRaw('LOWER(email) = ?', [$data['email']])->exists(), 'Correo ya registrado.', 'DUPLICATE_EMAIL', 409);
        $data['password_hash'] = Hash::make($data['password']);
        unset($data['password']);
        $data['rol'] ??= 'CONSULTA';
        $data['activo'] = 1;

        return response()->json(['ok' => true, 'message' => 'Usuario registrado correctamente.', 'data' => Usuario::create($data)->fresh()], 201);
    }

    /**
     * Devuelve el perfil del usuario autenticado.
     */
    public function me(Request $r)
    {
        return response()->json(['ok' => true, 'data' => $r->user()]);
    }

    /**
     * Lista todos los usuarios registrados (operación restringida al rol ADMIN).
     */
    public function users()
    {
        $users = Usuario::orderBy('id')->get();

        return response()->json(['ok' => true, 'total' => $users->count(), 'data' => $users]);
    }
}
