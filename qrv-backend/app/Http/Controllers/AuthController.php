<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Staff;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function registerOwner(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
        ]);

        return response()->json([
            'user' => $user,
            'token' => $user->createToken('owner-token')->plainTextToken,
            'role' => 'owner'
        ], 201);
    }

    public function loginOwner(Request $request)
    {
        $request->validate([
            'email' => 'required|string|email',
            'password' => 'required|string',
        ]);

        $user = User::where('email', $request->email)->first();

        if (! $user || ! Hash::check($request->password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        return response()->json([
            'user' => $user,
            'token' => $user->createToken('owner-token')->plainTextToken,
            'role' => 'owner'
        ]);
    }

    public function loginStaff(Request $request)
    {
        // TODO: Implement loginStaff
        return response()->json(['message' => 'Stubbed loginStaff'], 501);
    }

    public function logout(Request $request)
    {
        // TODO: Implement logout
        return response()->json(['message' => 'Stubbed logout'], 501);
    }
}

// Optimized at 2026-05-20 16:02:37
