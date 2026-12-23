<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class AiMenuExtractor
{
    public function extractFromImage(string $imagePath): array
    {
        $apiKey = config('services.gemini.key');
        if (!$apiKey) {
            throw new RuntimeException('Menu extraction is not configured.');
        }

        if (!file_exists($imagePath)) {
            throw new RuntimeException('Menu image could not be read.');
        }

        $imageData = base64_encode(file_get_contents($imagePath));
        $mimeType = mime_content_type($imagePath);

        set_time_limit(120);

        $response = Http::timeout(120)->withHeaders([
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
            Log::warning('Menu extraction provider returned HTTP '.$response->status());
            throw new RuntimeException('Menu extraction is temporarily unavailable.');
        }

        $data = json_decode($response->json('candidates.0.content.parts.0.text') ?? '', true);
        if (!is_array($data) || !isset($data['categories']) || !is_array($data['categories'])) {
            throw new RuntimeException('Menu extraction returned an invalid response.');
        }

        return $data;
    }
}
