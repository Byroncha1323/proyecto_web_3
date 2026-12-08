<?php

return [
    'jwt_secret' => env('JWT_SECRET') ?: env('APP_KEY'),
    'jwt_ttl' => (int) env('JWT_TTL', 480),
    'window' => (int) env('RATE_LIMIT_WINDOW_SECONDS', 60),
    'max_requests' => (int) env('RATE_LIMIT_MAX_REQUESTS', 100),
    'auth_max_requests' => (int) env('AUTH_RATE_LIMIT_MAX_REQUESTS', 20),
];
