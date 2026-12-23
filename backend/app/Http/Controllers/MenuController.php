<?php

namespace App\Http\Controllers;

use App\Models\Restaurant;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Services\AiMenuExtractor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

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

        if (!config('services.gemini.key')) {
            return response()->json(['message' => 'Menu extraction is not configured.'], 503);
        }

        $path = $request->file('menu_image')->store('temp_menus');
        try {
            return response()->json($extractor->extractFromImage(storage_path('app/private/'.$path)));
        } catch (RuntimeException $exception) {
            return response()->json(['message' => $exception->getMessage()], 503);
        } finally {
            Storage::delete($path);
        }
    }

    /**
     * Save the entire edited menu at once
     */
    public function bulkSave(Request $request)
    {
        $request->validate([
            'restaurant_id' => 'required|exists:restaurants,id',
            'categories' => 'required|array',
            'categories.*.name' => 'required|string',
            'categories.*.items' => 'required|array',
            'categories.*.items.*.name' => 'required|string',
            'categories.*.items.*.price' => 'required|numeric',
        ]);

        $restaurant = Restaurant::findOrFail($request->restaurant_id);
        if ($restaurant->user_id !== $request->user()->id && $request->user()->role !== 'admin') {
            abort(403);
        }

        DB::beginTransaction();
        try {
            // Delete existing menu for this restaurant (simplest approach for bulk save)
            // Or we could intelligently sync it. For now, wipe and replace.
            $restaurant->categories()->delete();

            foreach ($request->categories as $catIndex => $categoryData) {
                $category = $restaurant->categories()->create([
                    'name' => $categoryData['name'],
                    'display_order' => $catIndex,
                    'active' => true,
                ]);

                foreach ($categoryData['items'] as $itemIndex => $itemData) {
                    $category->items()->create([
                        'name' => $itemData['name'],
                        'description' => $itemData['description'] ?? null,
                        'price' => $itemData['price'],
                        'display_order' => $itemIndex,
                        'available' => true,
                    ]);
                }
            }
            DB::commit();
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json(['error' => 'Failed to save menu'], 500);
        }

        return response()->json(['message' => 'Menu saved successfully', 'categories' => $restaurant->categories()->with('items')->get()]);
    }

    /**
     * Get the full menu (Public access)
     */
    public function getPublicMenu($slug, $tableToken)
    {
        $restaurant = Restaurant::where('slug', $slug)->where('active', true)->firstOrFail();
        
        // Verify table token
        $table = $restaurant->tables()->where('qr_token', $tableToken)->where('active', true)->firstOrFail();

        $categories = $restaurant->categories()
            ->where('active', true)
            ->with(['items' => function ($query) {
                $query->where('available', true)->orderBy('display_order');
            }])
            ->orderBy('display_order')
            ->get();

        return response()->json([
            'restaurant' => [
                'id' => $restaurant->id,
                'name' => $restaurant->name,
                'currency' => $restaurant->currency,
            ],
            'table' => [
                'id' => $table->id,
                'number' => $table->number,
                'label' => $table->label,
            ],
            'categories' => $categories
        ]);
    }
}
