<?php

namespace App\Http\Controllers;

use App\Models\Restaurant;
use Illuminate\Http\Request;

class RestaurantController extends Controller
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
