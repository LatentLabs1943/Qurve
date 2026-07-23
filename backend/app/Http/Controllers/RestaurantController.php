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
        $user = $request->user();
        if ($user->role !== 'admin' && $restaurant->user_id !== $user->id) {
            abort(403);
        }

        return $restaurant->load('tables', 'categories.items', 'staff');
    }

    public function update(Request $request, Restaurant $restaurant)
    {
        $user = $request->user();
        if ($user->role !== 'admin' && $restaurant->user_id !== $user->id) {
            abort(403);
        }

        $request->validate([
            'name' => 'sometimes|string|max:255',
            'slug' => 'sometimes|string|max:255|unique:restaurants,slug,' . $restaurant->id,
            'description' => 'nullable|string',
            'address' => 'nullable|string',
            'phone' => 'nullable|string',
        ]);

        $restaurant->update($request->all());

        return response()->json($restaurant);
    }

    public function destroy(Restaurant $restaurant, Request $request)
    {
        $user = $request->user();
        if ($user->role !== 'admin' && $restaurant->user_id !== $user->id) {
            abort(403);
        }

        $restaurant->delete();
        return response()->json(null, 204);
    }
}
