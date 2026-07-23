<?php

namespace App\Services;

use SimpleSoftwareIO\QrCode\Facades\QrCode;

class QrCodeService
{
    /**
     * Generate a QR code for a specific table
     */
    public function generateForTable(string $restaurantSlug, string $tableToken): string
    {
        $frontendUrl = env('FRONTEND_URL', 'http://localhost:5173');
        
        // Example URL: http://localhost:5173/r/my-restaurant/xyz123
        $url = "{$frontendUrl}/r/{$restaurantSlug}/{$tableToken}";

        // Returns raw SVG string
        return QrCode::size(300)
            ->style('round')
            ->margin(1)
            ->generate($url);
    }
}
