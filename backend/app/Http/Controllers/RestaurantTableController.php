<?php

namespace App\Http\Controllers;

use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Services\QrCodeService;
use Illuminate\Http\Request;

class RestaurantTableController extends Controller
{
    public function index(Request $request)
    {
        $request->validate(['restaurant_id' => 'required|exists:restaurants,id']);
        
        $restaurant = Restaurant::findOrFail($request->restaurant_id);
        if ($restaurant->user_id !== $request->user()->id && $request->user()->role !== 'admin') {
            abort(403);
        }

        return $restaurant->tables;
    }

    public function store(Request $request)
    {
        $request->validate([
            'restaurant_id' => 'required|exists:restaurants,id',
            'number' => 'required|string',
            'label' => 'nullable|string',
        ]);

        $restaurant = Restaurant::findOrFail($request->restaurant_id);
        if ($restaurant->user_id !== $request->user()->id && $request->user()->role !== 'admin') {
            abort(403);
        }

        $table = $restaurant->tables()->create($request->only(['number', 'label']));

        return response()->json($table->refresh(), 201);
    }

    public function downloadQr(RestaurantTable $table, QrCodeService $qrService, Request $request)
    {
        $restaurant = $table->restaurant;
        if ($restaurant->user_id !== $request->user()->id && $request->user()->role !== 'admin') {
            abort(403);
        }

        $svg = $qrService->generateForTable($restaurant->slug, $table->qr_token);
        
        return response($svg, 200, [
            'Content-Type' => 'image/svg+xml',
            'Content-Disposition' => 'attachment; filename="table-' . $table->number . '-qr.svg"',
        ]);
    }

    public function destroy(RestaurantTable $table, Request $request)
    {
        $restaurant = $table->restaurant;
        if ($restaurant->user_id !== $request->user()->id && $request->user()->role !== 'admin') {
            abort(403);
        }

        $table->delete();
        return response()->json(null, 204);
    }
}
