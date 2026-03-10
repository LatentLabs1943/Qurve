<?php

namespace App\Http\Controllers;

use App\Models\Staff;
use App\Models\Restaurant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class StaffController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        // Assume owner
        $restaurantIds = Restaurant::where('user_id', $user->id)->pluck('id');
        
        return Staff::whereIn('restaurant_id', $restaurantIds)->get();
    }

    public function store(Request $request)
    {
        $request->validate([
            'restaurant_id' => 'required|exists:restaurants,id',
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:staff',
            'password' => 'required|string|min:8',
            'role' => ['required', Rule::in(['chef', 'waiter', 'manager'])],
        ]);

        // Security check: ensure the user owns the restaurant
        $restaurant = Restaurant::findOrFail($request->restaurant_id);
        if ($restaurant->user_id !== $request->user()->id && $request->user()->role !== 'admin') {
            abort(403);
        }

        $staff = Staff::create([
            'restaurant_id' => $request->restaurant_id,
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'role' => $request->role,
            'active' => true,
        ]);

        return response()->json($staff, 201);
    }

    public function show(Staff $staff, Request $request)
    {
        // TODO: Implement show
        return response()->json(['message' => 'Stubbed show'], 501);
    }

    public function update(Request $request, Staff $staff)
    {
        // TODO: Implement update
        return response()->json(['message' => 'Stubbed update'], 501);
    }

    public function destroy(Staff $staff, Request $request)
    {
        // TODO: Implement destroy
        return response()->json(['message' => 'Stubbed destroy'], 501);
    }
}

// Optimized at 2026-03-10 10:20:16
