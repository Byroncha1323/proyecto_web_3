<?php

return [
    'token_ttl' => (int) env('SANCTUM_TOKEN_EXPIRATION', 480),
    'window' => (int) env('RATE_LIMIT_WINDOW_SECONDS', 60),
    'max_requests' => (int) env('RATE_LIMIT_MAX_REQUESTS', 100),
    'auth_max_requests' => (int) env('AUTH_RATE_LIMIT_MAX_REQUESTS', 20),
];
