<?php

namespace App\Http\Controllers;

use App\Models\GuestDevice;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Models\MenuItem;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\DB;

class OrderController extends Controller
{
    private const GUEST_DEVICE_COOKIE = 'qurve_guest_device';
    private const GUEST_DEVICE_COOKIE_MINUTES = 60 * 24 * 365;

    /**
     * KPI summary for the owner dashboard overview.
     */
    public function ownerStats(Request $request)
    {
        // TODO: Implement ownerStats
        return response()->json(['message' => 'Stubbed ownerStats'], 501);
    }

    /**
     * Paginated, filterable order history for the owner.
     */
    public function ownerOrders(Request $request)
    {
        // TODO: Implement ownerOrders
        return response()->json(['message' => 'Stubbed ownerOrders'], 501);
    }

    /**
     * Owner marks an order as paid (cash).
     */
    public function markAsPaid(Request $request, Order $order)
    {
        // TODO: Implement markAsPaid
        return response()->json(['message' => 'Stubbed markAsPaid'], 501);
    }

    /**
     * Create a new order from the public customer portal.
     */
    public function placePublicOrder(Request $request, $slug, $tableToken)
    {
        // TODO: Implement placePublicOrder
        return response()->json(['message' => 'Stubbed placePublicOrder'], 501);
    
        // TODO: Implement getPublicMyOrders
        return response()->json(['message' => 'Stubbed getPublicMyOrders'], 501);
    }

    public function getPublicTableStatus(Request $request, $slug, $tableToken, $orderId)
    {
        // TODO: Implement getPublicTableStatus
        return response()->json(['message' => 'Stubbed getPublicTableStatus'], 501);
    }
    /**
     * Get order status for customers using their session token.
     */
    public function getPublicStatus(Request $request, $slug, $orderId)
    {
        // TODO: Implement getPublicStatus
        return response()->json(['message' => 'Stubbed getPublicStatus'], 501);
    }

    private function resolveGuestDevice(Request $request): array
    {
        $rawToken = $request->cookie(self::GUEST_DEVICE_COOKIE);

        if (!is_string($rawToken) || strlen($rawToken) < 32 || strlen($rawToken) > 128) {
            $rawToken = Str::random(64);
        }

        $guestDevice = GuestDevice::firstOrCreate(
            ['token_hash' => hash('sha256', $rawToken)],
            ['last_seen_at' => now()]
        );

        if (!$guestDevice->wasRecentlyCreated) {
            $guestDevice->forceFill(['last_seen_at' => now()])->save();
        }

        return [$guestDevice, $rawToken];
    }

    private function guestDeviceCookie(Request $request, string $rawToken): \Symfony\Component\HttpFoundation\Cookie
    {
        return cookie(
            self::GUEST_DEVICE_COOKIE,
            $rawToken,
            self::GUEST_DEVICE_COOKIE_MINUTES,
            '/',
            null,
            $request->isSecure(),
            true,
            false,
            'lax'
        );
    }

    private function publicGuestOrder(Request $request, string $slug, string $tableToken, int|string $orderId): array
    {
        [$guestDevice, $guestDeviceToken] = $this->resolveGuestDevice($request);

        $restaurant = Restaurant::where('slug', $slug)->firstOrFail();
        $table = $restaurant->tables()->where('qr_token', $tableToken)->firstOrFail();

        $order = Order::where('restaurant_id', $restaurant->id)
            ->where('table_id', $table->id)
            ->where('guest_device_id', $guestDevice->id)
            ->where('id', $orderId)
            ->with('items.menuItem')
            ->firstOrFail();

        return [$order, $guestDeviceToken];
    }
    private function publicOrderPayload(Order $order): array
    {
        return [
            'id' => $order->id,
            'customer_name' => $order->customer_name,
            'status' => $order->status,
            'payment_status' => $order->payment_status,
            'payment_method' => $order->payment_method,
            'subtotal' => (string) $order->subtotal,
            'tip_amount' => (string) $order->tip_amount,
            'total' => (string) $order->total,
            'notes' => $order->notes,
            'received_at' => $order->received_at,
            'created_at' => $order->created_at,
            'updated_at' => $order->updated_at,
            'queue_position' => $this->queueAheadCount($order),
            'items' => $order->items->map(fn ($item) => [
                'id' => $item->id,
                'quantity' => $item->quantity,
                'unit_price' => (string) $item->unit_price,
                'special_note' => $item->special_note,
                'status' => $item->status,
                'menu_item' => $item->menuItem ? [
                    'id' => $item->menuItem->id,
                    'name' => $item->menuItem->name,
                    'description' => $item->menuItem->description,
                    'price' => (string) $item->menuItem->price,
                ] : null,
            ])->values(),
        ];
    }

    private function queueAheadCount(Order $order): int
    {
        if (!in_array($order->status, ['placed', 'in_progress'], true)) {
            return 0;
        }

        return Order::where('restaurant_id', $order->restaurant_id)
            ->whereIn('status', ['placed', 'in_progress'])
            ->where('id', '<', $order->id)
            ->count();
    }

    /**
     * Staff/Admin endpoint to view all orders.
     */
    public function index(Request $request)
    {
        // For brevity, assuming the user is owner and looking at their first restaurant
        $restaurantId = Restaurant::where('user_id', $request->user()->id)->value('id');
        
        // Staff logic would look up the staff's restaurant_id
        if ($request->user() instanceof \App\Models\Staff) {
            $restaurantId = $request->user()->restaurant_id;
        }

        return Order::where('restaurant_id', $restaurantId)
                    ->with(['table', 'items.menuItem'])
                    ->orderBy('created_at', 'desc')
                    ->get();
    }

    /**
     * Staff/Admin update order status.
     */
    public function updateStatus(Request $request, Order $order)
    {
        // TODO: Implement updateStatus
        return response()->json(['message' => 'Stubbed updateStatus'], 501);
    }

    public function cancelPublicTableOrder(Request $request, $slug, $tableToken, $orderId)
    {
        // TODO: Implement cancelPublicTableOrder
        return response()->json(['message' => 'Stubbed cancelPublicTableOrder'], 501);
    }

    public function customerTableReceived(Request $request, $slug, $tableToken, $orderId)
    {
        // TODO: Implement customerTableReceived
        return response()->json(['message' => 'Stubbed customerTableReceived'], 501);
    }
    /**
     * Cancel an order from the public portal.
     */
    public function cancelPublicOrder(Request $request, $slug, $orderId)
    {
        // TODO: Implement cancelPublicOrder
        return response()->json(['message' => 'Stubbed cancelPublicOrder'], 501);
    }

    /**
     * Customer confirms they received the order.
     * Fires a broadcast notification to the staff channel.
     */
    public function customerReceived(Request $request, $slug, $orderId)
    {
        // TODO: Implement customerReceived
        return response()->json(['message' => 'Stubbed customerReceived'], 501);
    }

    /**
     * Staff/Admin update specific item status.
     */
    public function updateItemStatus(Request $request, Order $order, \App\Models\OrderItem $item)
    {
        // TODO: Implement updateItemStatus
        return response()->json(['message' => 'Stubbed updateItemStatus'], 501);
    }
}
