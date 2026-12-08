<?php

namespace App\Http\Controllers;

use App\Models\Usuario;
use App\Services\Rules;
use Firebase\JWT\JWT;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function login(Request $r)
    {
        $data = Rules::validate($r->all(), ['email' => 'required|string|email', 'password' => 'required|string']);
        $user = Usuario::whereRaw('LOWER(email) = ?', [strtolower($data['email'])])->first();
        Rules::check($user && $user->activo && Hash::check($data['password'], $user->password_hash), 'Credenciales inválidas.', 'INVALID_CREDENTIALS', 401);
        $ttl = config('agro.jwt_ttl') * 60;
        $token = JWT::encode(['sub' => $user->id, 'iat' => time(), 'exp' => time() + $ttl], config('agro.jwt_secret'), 'HS256');

        return response()->json(['ok' => true, 'message' => 'Autenticación exitosa.', 'data' => ['token' => $token, 'tokenType' => 'Bearer', 'expiresIn' => config('agro.jwt_ttl').'m', 'usuario' => $user]]);
    }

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

    public function me(Request $r)
    {
        return response()->json(['ok' => true, 'data' => $r->user()]);
    }

    public function users()
    {
        $users = Usuario::orderBy('id')->get();

        return response()->json(['ok' => true, 'total' => $users->count(), 'data' => $users]);
    }
}
