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
        // TODO: Implement registerOwner
        return response()->json(['message' => 'Stubbed registerOwner'], 501);
    }

    public function loginOwner(Request $request)
    {
        // TODO: Implement loginOwner
        return response()->json(['message' => 'Stubbed loginOwner'], 501);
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
