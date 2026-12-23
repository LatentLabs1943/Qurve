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
            'slug' => ['required', 'string', 'max:80', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', 'unique:restaurants'],
            'description' => 'nullable|string|max:500',
            'address' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:40',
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

        $data = $request->validate([
            'name' => 'sometimes|string|max:255',
            'slug' => ['sometimes', 'string', 'max:80', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', 'unique:restaurants,slug,'.$restaurant->id],
            'description' => 'nullable|string|max:500',
            'address' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:40',
        ]);

        $restaurant->update($data);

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
