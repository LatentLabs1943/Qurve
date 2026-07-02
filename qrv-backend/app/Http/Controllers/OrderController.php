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
        $restaurantId = Restaurant::where('user_id', $request->user()->id)->value('id');
        if (!$restaurantId) return response()->json(['error' => 'Restaurant not found'], 404);

        $todayRevenue = Order::where('restaurant_id', $restaurantId)
            ->where('payment_status', 'paid')
            ->whereDate('created_at', today())
            ->sum('total');

        $activeOrders = Order::where('restaurant_id', $restaurantId)
            ->whereNotIn('status', ['delivered', 'cancelled'])
            ->count();

        $totalTables = RestaurantTable::where('restaurant_id', $restaurantId)->count();

        return response()->json([
            'today_revenue'  => (float) $todayRevenue,
            'active_orders'  => $activeOrders,
            'total_tables'   => $totalTables,
        ]);
    }

    /**
     * Paginated, filterable order history for the owner.
     */
    public function ownerOrders(Request $request)
    {
        $restaurantId = Restaurant::where('user_id', $request->user()->id)->value('id');
        if (!$restaurantId) return response()->json(['error' => 'Restaurant not found'], 404);

        $query = Order::where('restaurant_id', $restaurantId)
            ->with(['table', 'items.menuItem'])
            ->orderBy('created_at', 'desc');

        if ($request->filled('status') && $request->status !== 'all') {
            $query->where('status', $request->status);
        }

        if ($request->filled('date_range') && $request->date_range !== 'all') {
            match ($request->date_range) {
                'today' => $query->whereDate('created_at', today()),
                'week'  => $query->whereBetween('created_at', [now()->startOfWeek(), now()->endOfWeek()]),
                'month' => $query->whereMonth('created_at', now()->month)->whereYear('created_at', now()->year),
                default => null,
            };
        }

        if ($request->filled('table_id')) {
            $query->where('table_id', $request->table_id);
        }

        return $query->paginate($request->input('per_page', 20));
    }

    /**
     * Owner marks an order as paid (cash).
     */
    public function markAsPaid(Request $request, Order $order)
    {
        $restaurantId = Restaurant::where('user_id', $request->user()->id)->value('id');
        if ($order->restaurant_id !== $restaurantId) abort(403);

        $order->update([
            'payment_status' => 'paid',
            'payment_method' => $request->input('payment_method', 'cash'),
        ]);

        broadcast(new \App\Events\OrderStatusUpdated($order->load('items.menuItem')));

        return response()->json($order);
    }

    /**
     * Create a new order from the public customer portal.
     */
    public function placePublicOrder(Request $request, $slug, $tableToken)
    {
        $request->validate([
            'customer_name' => 'nullable|string|max:100',
            'items' => 'required|array|min:1',
            'items.*.menu_item_id' => 'required|exists:menu_items,id',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.special_note' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $restaurant = Restaurant::where('slug', $slug)->firstOrFail();
        $table = $restaurant->tables()->where('qr_token', $tableToken)->firstOrFail();
        [$guestDevice, $guestDeviceToken] = $this->resolveGuestDevice($request);

        $sessionToken = (string) Str::uuid();
        $subtotal = 0;

        DB::beginTransaction();
        try {
            $order = Order::create([
                'restaurant_id' => $restaurant->id,
                'table_id' => $table->id,
                'guest_device_id' => $guestDevice->id,
                'session_token' => $sessionToken,
                'customer_name' => $request->customer_name,
                'status' => 'placed',
                'payment_status' => 'unpaid',
                'notes' => $request->notes,
                'subtotal' => 0, // calculated below
                'total' => 0,
            ]);

            foreach ($request->items as $itemData) {
                $menuItem = MenuItem::findOrFail($itemData['menu_item_id']);
                
                $lineTotal = $menuItem->price * $itemData['quantity'];
                $subtotal += $lineTotal;

                $order->items()->create([
                    'menu_item_id' => $menuItem->id,
                    'quantity' => $itemData['quantity'],
                    'unit_price' => $menuItem->price,
                    'special_note' => $itemData['special_note'] ?? null,
                ]);
            }

            $order->update([
                'subtotal' => $subtotal,
                'total' => $subtotal, // Tax/tip can be added later
            ]);

            DB::commit();

            // Fire WebSockets event to the restaurant's staff channel
            broadcast(new \App\Events\OrderPlaced($order))->toOthers();

            return response()->json([
                'message' => 'Order placed successfully',
                'order_id' => $order->id,
            ], 201)->cookie($this->guestDeviceCookie($request, $guestDeviceToken));
            
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json(['error' => 'Order failed'], 500);
        }
    }

    /**
     * Get all active orders placed from this browser for the scanned table.
     */
    public function getPublicMyOrders(Request $request, $slug, $tableToken)
    {
        [$guestDevice, $guestDeviceToken] = $this->resolveGuestDevice($request);

        $restaurant = Restaurant::where('slug', $slug)->firstOrFail();
        $table = $restaurant->tables()->where('qr_token', $tableToken)->firstOrFail();

        $orders = Order::where('restaurant_id', $restaurant->id)
            ->where('table_id', $table->id)
            ->where('guest_device_id', $guestDevice->id)
            ->where('status', '!=', 'cancelled')
            ->where(function ($query) {
                $query->where('status', '!=', 'delivered')
                    ->orWhere('payment_status', 'unpaid');
            })
            ->with('items.menuItem')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (Order $order) => $this->publicOrderPayload($order))
            ->values();

        return response()->json(['orders' => $orders])
            ->cookie($this->guestDeviceCookie($request, $guestDeviceToken));
    }

    public function getPublicTableStatus(Request $request, $slug, $tableToken, $orderId)
    {
        [$order, $guestDeviceToken] = $this->publicGuestOrder($request, $slug, $tableToken, $orderId);

        return response()->json($this->publicOrderPayload($order))
            ->cookie($this->guestDeviceCookie($request, $guestDeviceToken));
    }
    /**
     * Get order status for customers using their session token.
     */
    public function getPublicStatus(Request $request, $slug, $orderId)
    {
        $request->validate(['session_token' => 'required|string']);

        $restaurant = Restaurant::where('slug', $slug)->firstOrFail();
        $order = Order::where('restaurant_id', $restaurant->id)
                      ->where('id', $orderId)
                      ->where('session_token', $request->session_token)
                      ->with('items.menuItem')
                      ->firstOrFail();

        return response()->json($this->publicOrderPayload($order));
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
        $request->validate([
            'status' => 'required|in:placed,in_progress,ready,delivered,cancelled'
        ]);

        $newStatus = $request->status;

        // Constraint: Mark Ready only if all items are done
        if ($newStatus === 'ready') {
            $allDone = $order->items()->where('status', '!=', 'done')->count() === 0;
            if (!$allDone) {
                return response()->json(['error' => 'All items must be marked as Done before the order can be Ready.'], 422);
            }
        }

        // Constraint: Mark Delivered only if customer has confirmed receipt
        if ($newStatus === 'delivered' && !$order->received_at) {
            return response()->json(['error' => 'Order cannot be marked as Delivered until the customer confirms receipt.'], 422);
        }

        $order->update(['status' => $newStatus]);

        // Fire WebSockets event to update customer tracking page and staff board
        broadcast(new \App\Events\OrderStatusUpdated($order->load(['table', 'items.menuItem'])));

        return response()->json($order);
    }

    public function cancelPublicTableOrder(Request $request, $slug, $tableToken, $orderId)
    {
        [$order, $guestDeviceToken] = $this->publicGuestOrder($request, $slug, $tableToken, $orderId);

        if ($order->status !== 'placed' || $order->payment_status !== 'unpaid') {
            return response()->json(['error' => 'Order cannot be cancelled at this stage.'], 400)
                ->cookie($this->guestDeviceCookie($request, $guestDeviceToken));
        }

        $order->update(['status' => 'cancelled']);

        broadcast(new \App\Events\OrderStatusUpdated($order));

        return response()->json(['message' => 'Order cancelled'])
            ->cookie($this->guestDeviceCookie($request, $guestDeviceToken));
    }

    public function customerTableReceived(Request $request, $slug, $tableToken, $orderId)
    {
        [$order, $guestDeviceToken] = $this->publicGuestOrder($request, $slug, $tableToken, $orderId);

        $order->update(['received_at' => now()]);

        broadcast(new \App\Events\OrderReceivedByCustomer($order->load('table')));

        return response()->json(['message' => 'Receipt confirmed'])
            ->cookie($this->guestDeviceCookie($request, $guestDeviceToken));
    }
    /**
     * Cancel an order from the public portal.
     */
    public function cancelPublicOrder(Request $request, $slug, $orderId)
    {
        $request->validate(['session_token' => 'required|string']);

        $restaurant = Restaurant::where('slug', $slug)->firstOrFail();
        $order = Order::where('restaurant_id', $restaurant->id)
                      ->where('id', $orderId)
                      ->where('session_token', $request->session_token)
                      ->firstOrFail();

        if ($order->status !== 'placed' || $order->payment_status !== 'unpaid') {
            return response()->json(['error' => 'Order cannot be cancelled at this stage.'], 400);
        }

        $order->update(['status' => 'cancelled']);
        
        broadcast(new \App\Events\OrderStatusUpdated($order));

        return response()->json(['message' => 'Order cancelled']);
    }

    /**
     * Customer confirms they received the order.
     * Fires a broadcast notification to the staff channel.
     */
    public function customerReceived(Request $request, $slug, $orderId)
    {
        $request->validate(['session_token' => 'required|string']);

        $restaurant = Restaurant::where('slug', $slug)->firstOrFail();
        $order = Order::where('restaurant_id', $restaurant->id)
                      ->where('id', $orderId)
                      ->where('session_token', $request->session_token)
                      ->firstOrFail();

        // Persist the receipt confirmation
        $order->update(['received_at' => now()]);

        // Broadcast to staff so they get notified
        broadcast(new \App\Events\OrderReceivedByCustomer($order->load('table')));

        return response()->json(['message' => 'Receipt confirmed']);
    }

    /**
     * Staff/Admin update specific item status.
     */
    public function updateItemStatus(Request $request, Order $order, \App\Models\OrderItem $item)
    {
        $request->validate([
            'status' => 'required|in:pending,preparing,done'
        ]);

        if ($item->order_id !== $order->id) {
            abort(404);
        }

        $item->update(['status' => $request->status]);

        // Broadcast order update
        broadcast(new \App\Events\OrderStatusUpdated($order->load('items.menuItem')));

        return response()->json($item);
    }

        [$guestDevice, $guestDeviceToken] = $this->resolveGuestDevice($request);

        $restaurant = Restaurant::where('slug', $slug)->firstOrFail();
        $table = $restaurant->tables()->where('qr_token', $tableToken)->firstOrFail();

        $orders = Order::where('restaurant_id', $restaurant->id)
            ->where('table_id', $table->id)
            ->where('guest_device_id', $guestDevice->id)
            ->where('status', '!=', 'cancelled')
            ->where(function ($query) {
                $query->where('status', '!=', 'delivered')
                    ->orWhere('payment_status', 'unpaid');
            })
            ->with('items.menuItem')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (Order $order) => $this->publicOrderPayload($order))
            ->values();

        return response()->json(['orders' => $orders])
            ->cookie($this->guestDeviceCookie($request, $guestDeviceToken));
    }

    public function getPublicTableStatus(Request $request, $slug, $tableToken, $orderId)
    {
        [$order, $guestDeviceToken] = $this->publicGuestOrder($request, $slug, $tableToken, $orderId);

        return response()->json($this->publicOrderPayload($order))
            ->cookie($this->guestDeviceCookie($request, $guestDeviceToken));
    }
    /**
     * Get order status for customers using their session token.
     */
    public function getPublicStatus(Request $request, $slug, $orderId)
    {
        $request->validate(['session_token' => 'required|string']);

        $restaurant = Restaurant::where('slug', $slug)->firstOrFail();
        $order = Order::where('restaurant_id', $restaurant->id)
                      ->where('id', $orderId)
                      ->where('session_token', $request->session_token)
                      ->with('items.menuItem')
                      ->firstOrFail();

        return response()->json($this->publicOrderPayload($order));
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

// Optimized at 2026-07-02 11:04:08
