<?php

namespace App\Http\Controllers;

use App\Models\Restaurant;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Services\AiMenuExtractor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class MenuController extends Controller
{
    public function index(Request $request)
    {
        $request->validate(['restaurant_id' => 'required|integer|exists:restaurants,id']);
        $restaurant = Restaurant::findOrFail($request->integer('restaurant_id'));
        $this->authorizeRestaurant($request, $restaurant);

        return response()->json($this->menuPayload($restaurant));
    }

    /**
     * Extract menu from an uploaded image (Phase 2)
     */
    public function extractFromImage(Request $request, AiMenuExtractor $extractor)
    {
        $request->validate([
            'restaurant_id' => 'required|exists:restaurants,id',
            'menu_image' => 'required|mimetypes:image/jpeg,image/png,image/webp|max:10240',
        ]);

        $restaurant = Restaurant::findOrFail($request->restaurant_id);
        $this->authorizeRestaurant($request, $restaurant);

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
            'restaurant_id' => 'required|integer|exists:restaurants,id',
            'menu_version' => 'required|integer|min:0',
            'categories' => 'required|array|min:1|max:25',
            'categories.*.name' => 'required|string|max:100',
            'categories.*.items' => 'required|array|min:1|max:60',
            'categories.*.items.*.name' => 'required|string|max:150',
            'categories.*.items.*.description' => 'nullable|string|max:500',
            'categories.*.items.*.price' => 'required|numeric|min:0|max:999999.99|decimal:0,2',
            'categories.*.items.*.available' => 'sometimes|boolean',
        ]);

        if (collect($request->input('categories'))->sum(fn ($category) => count($category['items'])) > 300) {
            throw ValidationException::withMessages(['categories' => 'A menu can contain at most 300 items.']);
        }

        $restaurant = Restaurant::findOrFail($request->integer('restaurant_id'));
        $this->authorizeRestaurant($request, $restaurant);

        $result = DB::transaction(function () use ($request, $restaurant) {
            $restaurant = Restaurant::whereKey($restaurant->id)->lockForUpdate()->firstOrFail();
            if ($restaurant->menu_version !== $request->integer('menu_version')) {
                return response()->json([
                    'message' => 'This menu changed in another session. Reload the live menu before publishing.',
                    'menu_version' => $restaurant->menu_version,
                ], 409);
            }

            $oldCategories = $restaurant->categories()->where('active', true)->pluck('id');
            if ($oldCategories->isNotEmpty()) {
                MenuItem::whereIn('category_id', $oldCategories)->update(['available' => false]);
                MenuCategory::whereIn('id', $oldCategories)->update(['active' => false]);
            }

            foreach ($request->input('categories') as $catIndex => $categoryData) {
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
                        'available' => $itemData['available'] ?? true,
                    ]);
                }
            }
            $restaurant->forceFill(['menu_version' => $restaurant->menu_version + 1])->save();

            return response()->json($this->menuPayload($restaurant->refresh()));
        });

        return $result;
    }

    private function authorizeRestaurant(Request $request, Restaurant $restaurant): void
    {
        if ($restaurant->user_id !== $request->user()->id && $request->user()->role !== 'admin') {
            abort(403);
        }
    }

    private function menuPayload(Restaurant $restaurant): array
    {
        return [
            'restaurant' => ['id' => $restaurant->id, 'name' => $restaurant->name, 'currency' => $restaurant->currency],
            'menu_version' => $restaurant->menu_version,
            'categories' => $restaurant->categories()->where('active', true)->with('items')->get(),
        ];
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
