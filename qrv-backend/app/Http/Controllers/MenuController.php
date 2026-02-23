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
        // TODO: Implement extractFromImage
        return response()->json(['message' => 'Stubbed extractFromImage'], 501);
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
