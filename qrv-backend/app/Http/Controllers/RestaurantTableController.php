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
        // TODO: Implement index
        return response()->json(['message' => 'Stubbed index'], 501);
    }

    public function store(Request $request)
    {
        // TODO: Implement store
        return response()->json(['message' => 'Stubbed store'], 501);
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
