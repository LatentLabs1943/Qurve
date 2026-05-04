<?php

namespace App\Http\Controllers;

use App\Models\Restaurant;
use Illuminate\Http\Request;

class RestaurantController extends Controller
{
    public function index(Request $request)
    {
        // Admin sees all, Owner sees theirs
        $user = $request->user();
        if ($user->role === 'admin') {
            return Restaurant::with('owner')->get();
        }
        return Restaurant::where('user_id', $user->id)->get();
    }

    public function store(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'slug' => 'required|string|max:255|unique:restaurants',
            'description' => 'nullable|string',
            'address' => 'nullable|string',
            'phone' => 'nullable|string',
        ]);

        $restaurant = Restaurant::create([
            'user_id' => $request->user()->id,
            'name' => $request->name,
            'slug' => $request->slug,
            'description' => $request->description,
            'address' => $request->address,
            'phone' => $request->phone,
            'subscription_status' => 'trial',
            'active' => true,
        ]);

        return response()->json($restaurant, 201);
    }

    public function show(Restaurant $restaurant, Request $request)
    {
        // TODO: Implement show
        return response()->json(['message' => 'Stubbed show'], 501);
    }

    public function update(Request $request, Restaurant $restaurant)
    {
        // TODO: Implement update
        return response()->json(['message' => 'Stubbed update'], 501);
    }

    public function destroy(Restaurant $restaurant, Request $request)
    {
        // TODO: Implement destroy
        return response()->json(['message' => 'Stubbed destroy'], 501);
    }
}

// Optimized at 2026-05-04 12:31:58
