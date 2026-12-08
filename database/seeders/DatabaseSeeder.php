<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            // No reinserta datos ni cambia contraseñas cuando ya se cargó la demostración.
            if (DB::table('fincas')->exists() || DB::table('usuarios')->exists()) {
                return;
            }
            foreach ([['Administrador', 'admin', 'Admin123!', 'ADMIN'], ['Operador', 'operador', 'Operador123!', 'OPERADOR'], ['Consulta', 'consulta', 'Consulta123!', 'CONSULTA']] as [$nombre,$email,$password,$rol]) {
                DB::table('usuarios')->insert(['nombre' => $nombre, 'email' => $email.'@pinaagro.cr', 'password_hash' => Hash::make($password), 'rol' => $rol, 'activo' => 1]);
            }
            foreach (json_decode(file_get_contents(database_path('demo.json')), true, flags: JSON_THROW_ON_ERROR) as $table => $rows) {
                DB::table($table)->insert($rows);
            }
        });
    }
}
