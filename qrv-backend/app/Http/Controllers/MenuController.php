<?php

namespace App\Http\Controllers;

use App\Models\Restaurant;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Services\AiMenuExtractor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class MenuController extends Controller
{
    /**
     * Extract menu from an uploaded image (Phase 2)
     */
    public function extractFromImage(Request $request, AiMenuExtractor $extractor)
    {
        $request->validate([
            'restaurant_id' => 'required|exists:restaurants,id',
            'menu_image' => 'required|image|max:10240', // 10MB max
        ]);

        $restaurant = Restaurant::findOrFail($request->restaurant_id);
        if ($restaurant->user_id !== $request->user()->id && $request->user()->role !== 'admin') {
            abort(403);
        }

        $path = $request->file('menu_image')->store('temp_menus');
        $fullPath = storage_path('app/private/' . $path);

        // Call Gemini
        $extractedData = $extractor->extractFromImage($fullPath);

        // Delete temp file
        Storage::delete($path);

        return response()->json($extractedData);
    }

    /**
     * Save the entire edited menu at once
     */
    public function bulkSave(Request $request)
    {
        // TODO: Implement bulkSave
        return response()->json(['message' => 'Stubbed bulkSave'], 501);
    }

    /**
     * Get the full menu (Public access)
     */
    public function getPublicMenu($slug, $tableToken)
    {
        // TODO: Implement getPublicMenu
        return response()->json(['message' => 'Stubbed getPublicMenu'], 501);
    }
}

// Optimized at 2026-03-27 15:12:58
