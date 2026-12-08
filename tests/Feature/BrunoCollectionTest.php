<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BrunoCollectionTest extends TestCase
{
    use RefreshDatabase;

    public function test_collection_examples_run_in_order_against_laravel(): void
    {
        $this->seed();
        config(['agro.jwt_secret' => str_repeat('bruno-test-', 8), 'agro.max_requests' => 1000, 'agro.auth_max_requests' => 1000]);
        $variables = ['baseUrl' => ''];
        $files = glob(base_path('bruno/*/*.bru'));
        $files = array_filter($files, fn ($file) => basename($file) !== 'folder.bru' && basename(dirname($file)) !== 'environments');
        usort($files, function ($a, $b) {
            $folder = strcmp(dirname($a), dirname($b));
            if ($folder !== 0) {
                return $folder;
            }
            preg_match('/seq:\s*(\d+)/', file_get_contents($a), $sa);
            preg_match('/seq:\s*(\d+)/', file_get_contents($b), $sb);

            return (int) $sa[1] <=> (int) $sb[1];
        });
        foreach ($files as $file) {
            $source = file_get_contents($file);
            preg_match('/^(get|post|put|patch|delete)\s*\{\s*url:\s*([^\r\n]+)/m', $source, $request);
            $this->assertNotEmpty($request, 'Método y URL en '.$file);
            $replace = function ($text) use (&$variables) {
                return preg_replace_callback('/\{\{(\w+)\}\}/', function ($match) use (&$variables) {
                    $this->assertArrayHasKey($match[1], $variables, 'Variable de Bruno definida');

                    return (string) $variables[$match[1]];
                }, $text);
            };
            $url = $replace(trim($request[2]));
            $payload = [];
            if (preg_match('/body:json\s*\{\s*(\{.*?\})\s*\}/s', $source, $body)) {
                $payload = json_decode($replace($body[1]), true, flags: JSON_THROW_ON_ERROR);
            }
            $headers = [];
            if (! preg_match('/auth:\s*none/', $source)) {
                $token = $variables['token'] ?? null;
                if (preg_match('/auth:bearer\s*\{\s*token:\s*([^\r\n]+)/', $source, $bearer)) {
                    $token = $replace(trim($bearer[1]));
                }
                if ($token) {
                    $headers['Authorization'] = 'Bearer '.$token;
                }
            }
            // Each example supplies its own headers; do not carry authentication from a previous request.
            $response = $this->json(strtoupper($request[1]), $url, $payload, $headers);
            preg_match('/expect\(res\.status\)\.to\.equal\((\d+)\)/', $source, $expected);
            $this->assertNotEmpty($expected, 'Código de respuesta esperado en '.$file);
            $this->assertSame((int) $expected[1], $response->status(), basename($file).': '.$response->getContent());
            preg_match_all('/bru\.setEnvVar\("(\w+)",\s*res\.body\.data\.(token|id)\)/', $source, $captures, PREG_SET_ORDER);
            foreach ($captures as $capture) {
                $variables[$capture[1]] = $response->json('data.'.$capture[2]);
            }
        }
        $this->assertGreaterThan(50,count($files));
    }
}
