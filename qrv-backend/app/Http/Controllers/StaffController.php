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
        $restaurant = Restaurant::findOrFail($staff->restaurant_id);
        if ($restaurant->user_id !== $request->user()->id && $request->user()->role !== 'admin') {
            abort(403);
        }

        return $staff;
    }

    public function update(Request $request, Staff $staff)
    {
        $restaurant = Restaurant::findOrFail($staff->restaurant_id);
        if ($restaurant->user_id !== $request->user()->id && $request->user()->role !== 'admin') {
            abort(403);
        }

        $request->validate([
            'name' => 'sometimes|string|max:255',
            'email' => 'sometimes|string|email|max:255|unique:staff,email,' . $staff->id,
            'password' => 'nullable|string|min:8',
            'role' => ['sometimes', Rule::in(['chef', 'waiter', 'manager'])],
            'active' => 'boolean',
        ]);

        $data = $request->only(['name', 'email', 'role', 'active']);
        if ($request->filled('password')) {
            $data['password'] = Hash::make($request->password);
        }

        $staff->update($data);

        return response()->json($staff);
    }

    public function destroy(Staff $staff, Request $request)
    {
        $restaurant = Restaurant::findOrFail($staff->restaurant_id);
        if ($restaurant->user_id !== $request->user()->id && $request->user()->role !== 'admin') {
            abort(403);
        }

        $staff->delete();
        return response()->json(null, 204);
    }
}
