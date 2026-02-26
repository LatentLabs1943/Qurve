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
        // TODO: Implement index
        return response()->json(['message' => 'Stubbed index'], 501);
    }

    public function store(Request $request)
    {
        // TODO: Implement store
        return response()->json(['message' => 'Stubbed store'], 501);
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
