<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$key = config('services.gemini.key');
$response = Http::withoutVerifying()->get('https://generativelanguage.googleapis.com/v1beta/models?key=' . $key);

if ($response->successful()) {
    $models = collect($response->json('models'))->pluck('name')->toArray();
    echo json_encode($models, JSON_PRETTY_PRINT);
} else {
    echo "Error: " . $response->body();
}

// Refactor modification 998
