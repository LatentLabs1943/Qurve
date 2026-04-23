<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Config;

class AiMenuExtractor
{
    public function extractFromImage(string $imagePath): array
    {
        // 1. Use config instead of env
        $apiKey = config('services.gemini.key');
        
        if (!$apiKey) {
            Log::warning('GEMINI_API_KEY not set.');
            return $this->getMockData();
        }

        if (!file_exists($imagePath)) {
            Log::error("Image not found at: {$imagePath}");
            return $this->getMockData();
        }

        $imageData = base64_encode(file_get_contents($imagePath));
        $mimeType = mime_content_type($imagePath);

        set_time_limit(120);

        // 2. Use Response Schema for guaranteed JSON structure
        $response = Http::timeout(120)->withOptions([
            'verify' => false,
        ])->withHeaders([
            'Content-Type' => 'application/json',
        ])->post("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key={$apiKey}", [
            'contents' => [
                [
                    'parts' => [
                        ['text' => "Extract all menu categories and items from this image."],
                        [
                            'inline_data' => [
                                'mime_type' => $mimeType,
                                'data' => $imageData
                            ]
                        ]
                    ]
                ]
            ],
            'generationConfig' => [
                'response_mime_type' => 'application/json',
                'response_schema' => [
                    'type' => 'object',
                    'properties' => [
                        'categories' => [
                            'type' => 'array',
                            'items' => [
                                'type' => 'object',
                                'properties' => [
                                    'name' => ['type' => 'string'],
                                    'items' => [
                                        'type' => 'array',
                                        'items' => [
                                            'type' => 'object',
                                            'properties' => [
                                                'name' => ['type' => 'string'],
                                                'description' => ['type' => 'string'],
                                                'price' => ['type' => 'number'],
                                            ]
                                        ]
                                    ]
                                ]
                            ]
                        ]
                    ]
                ]
            ]
        ]);

        if ($response->failed()) {
            dd([
                'status' => $response->status(),
                'error_body' => $response->json(),
                'api_key_used' => substr($apiKey, 0, 5) . '...', 
            ]);
        }

        if ($response->successful()) {
            $data = $response->json('candidates.0.content.parts.0.text');
            // No need for str_replace; response_mime_type handles it
            return json_decode($data, true) ?? $this->getMockData();
        }
        
        Log::error('Gemini API Error: ' . $response->status() . ' - ' . $response->body());
        return $this->getMockData();
    }

    private function getMockData(): array
    {
        return [
            "categories" => [
                [
                    "name" => "Starters",
                    "items" => [
                        ["name" => "Bruschetta", "description" => "Grilled bread with garlic, tomatoes, olive oil", "price" => 8.50],
                        ["name" => "Calamari", "description" => "Fried squid rings with tartare sauce", "price" => 12.00]
                    ]
                ],
                [
                    "name" => "Main Courses",
                    "items" => [
                        ["name" => "Margherita Pizza", "description" => "Tomato, mozzarella, fresh basil", "price" => 14.00],
                        ["name" => "Spaghetti Carbonara", "description" => "Eggs, cheese, pancetta, and black pepper", "price" => 16.50]
                    ]
                ]
            ]
        ];
    }
}

// Optimized at 2026-04-23 12:40:43
