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

        $table = $restaurant->tables()->create($request->all());

        return response()->json($table, 201);
    }

    public function downloadQr(RestaurantTable $table, QrCodeService $qrService, Request $request)
    {
        // TODO: Implement downloadQr
        return response()->json(['message' => 'Stubbed downloadQr'], 501);
    }

    public function destroy(RestaurantTable $table, Request $request)
    {
        // TODO: Implement destroy
        return response()->json(['message' => 'Stubbed destroy'], 501);
    }
}

// Optimized at 2026-07-03 15:27:43
