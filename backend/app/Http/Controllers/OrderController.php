<?php

namespace App\Http\Controllers;

use App\Models\GuestDevice;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Models\MenuItem;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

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
        $this->authorizeOrderOperator($request, $order);
        $request->validate(['payment_method' => 'sometimes|in:cash']);
        if ($order->payment_status === 'paid') {
            return response()->json(['error' => 'Order is already paid.'], 409);
        }

        $order->update([
            'payment_status' => 'paid',
            'payment_method' => 'cash',
        ]);

        $this->broadcastSafely(new \App\Events\OrderStatusUpdated($order->load('items.menuItem')));

        return response()->json($order);
    }

    /**
     * Create a new order from the public customer portal.
     */
    public function placePublicOrder(Request $request, $slug, $tableToken)
    {
        $request->validate([
            'customer_name' => 'nullable|string|max:100',
            'items' => 'required|array|min:1|max:30',
            'items.*.menu_item_id' => 'required|exists:menu_items,id',
            'items.*.quantity' => 'required|integer|min:1|max:50',
            'items.*.special_note' => 'nullable|string|max:255',
            'notes' => 'nullable|string|max:1000',
        ]);

        $restaurant = Restaurant::where('slug', $slug)->where('active', true)->firstOrFail();
        $table = $restaurant->tables()->where('qr_token', $tableToken)->where('active', true)->firstOrFail();
        $itemIds = collect($request->input('items'))->pluck('menu_item_id')->unique();
        $menuItems = MenuItem::whereIn('id', $itemIds)
            ->where('available', true)
            ->whereHas('category', fn ($query) => $query->where('restaurant_id', $restaurant->id)->where('active', true))
            ->get()
            ->keyBy('id');

        if ($menuItems->count() !== $itemIds->count()) {
            throw ValidationException::withMessages(['items' => ['One or more items are unavailable for this restaurant.']]);
        }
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
                $menuItem = $menuItems[$itemData['menu_item_id']];
                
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
            $this->broadcastSafely(new \App\Events\OrderPlaced($order), true);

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
                    ->orWhere('payment_status', 'unpaid')
                    ->orWhereNull('received_at');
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
        $user = $request->user();
        if ($user instanceof Staff) {
            $query = Order::where('restaurant_id', $user->restaurant_id);
        } elseif ($user instanceof User) {
            $query = Order::whereHas('restaurant', fn ($restaurant) => $restaurant->where('user_id', $user->id));
        } else {
            abort(403);
        }

        return $query->with(['table', 'items.menuItem'])->orderBy('created_at', 'desc')->get();
    }

    /**
     * Staff/Admin update order status.
     */
    public function updateStatus(Request $request, Order $order)
    {
        $this->authorizeOrderOperator($request, $order);
        $request->validate([
            'status' => 'required|in:placed,in_progress,ready,delivered,cancelled'
        ]);

        $result = DB::transaction(function () use ($order, $request) {
            $current = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();
            $allowed = [
                'placed' => ['in_progress', 'cancelled'],
                'in_progress' => ['ready', 'cancelled'],
                'ready' => ['delivered'],
                'delivered' => [],
                'cancelled' => [],
            ];
            if (!in_array($request->status, $allowed[$current->status] ?? [], true)) {
                return response()->json(['error' => 'This order status transition is not allowed.'], 409);
            }
            if ($request->status === 'ready' && $current->items()->where('status', '!=', 'done')->exists()) {
                return response()->json(['error' => 'All items must be marked as Done before the order can be Ready.'], 422);
            }
            $current->update(['status' => $request->status]);
            return $current->load(['table', 'items.menuItem']);
        });

        if ($result instanceof \Illuminate\Http\JsonResponse) return $result;

        // Fire WebSockets event to update customer tracking page and staff board
        $this->broadcastSafely(new \App\Events\OrderStatusUpdated($result));

        return response()->json($result);
    }

    public function cancelPublicTableOrder(Request $request, $slug, $tableToken, $orderId)
    {
        [$order, $guestDeviceToken] = $this->publicGuestOrder($request, $slug, $tableToken, $orderId);

        if ($order->status !== 'placed' || $order->payment_status !== 'unpaid') {
            return response()->json(['error' => 'Order cannot be cancelled at this stage.'], 400)
                ->cookie($this->guestDeviceCookie($request, $guestDeviceToken));
        }

        $order->update(['status' => 'cancelled']);

        $this->broadcastSafely(new \App\Events\OrderStatusUpdated($order));

        return response()->json(['message' => 'Order cancelled'])
            ->cookie($this->guestDeviceCookie($request, $guestDeviceToken));
    }

    public function customerTableReceived(Request $request, $slug, $tableToken, $orderId)
    {
        [$order, $guestDeviceToken] = $this->publicGuestOrder($request, $slug, $tableToken, $orderId);
        return $this->confirmReceipt($order)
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
        
        $this->broadcastSafely(new \App\Events\OrderStatusUpdated($order));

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

        return $this->confirmReceipt($order);
    }

    private function confirmReceipt(Order $order): \Illuminate\Http\JsonResponse
    {
        $result = DB::transaction(function () use ($order) {
            $current = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();
            if ($current->status !== 'delivered') {
                return response()->json(['error' => 'Delivery must be recorded before receipt confirmation.'], 409);
            }
            if ($current->received_at !== null) {
                return response()->json(['message' => 'Receipt already confirmed']);
            }
            $current->update(['received_at' => now()]);
            return $current->load('table');
        });

        if ($result instanceof \Illuminate\Http\JsonResponse) return $result;
        $this->broadcastSafely(new \App\Events\OrderReceivedByCustomer($result));
        return response()->json(['message' => 'Receipt confirmed']);
    }

    /**
     * Staff/Admin update specific item status.
     */
    public function updateItemStatus(Request $request, Order $order, \App\Models\OrderItem $item)
    {
        $this->authorizeOrderOperator($request, $order);
        $request->validate([
            'status' => 'required|in:pending,preparing,done'
        ]);

        if ($item->order_id !== $order->id) {
            abort(404);
        }

        $result = DB::transaction(function () use ($order, $item, $request) {
            $currentOrder = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();
            $currentItem = \App\Models\OrderItem::whereKey($item->id)->lockForUpdate()->firstOrFail();
            $next = ['pending' => 'preparing', 'preparing' => 'done'];
            if ($currentOrder->status !== 'in_progress' || ($next[$currentItem->status] ?? null) !== $request->status) {
                return response()->json(['error' => 'This item status transition is not allowed.'], 409);
            }
            $currentItem->update(['status' => $request->status]);
            return $currentItem;
        });

        if ($result instanceof \Illuminate\Http\JsonResponse) return $result;

        // Broadcast order update
        $this->broadcastSafely(new \App\Events\OrderStatusUpdated($order->load('items.menuItem')));

        return response()->json($result);
    }

    private function authorizeOrderOperator(Request $request, Order $order): void
    {
        $user = $request->user();
        if ($user instanceof Staff && $user->active && (int) $user->restaurant_id === (int) $order->restaurant_id) {
            return;
        }
        if ($user instanceof User && Restaurant::whereKey($order->restaurant_id)->where('user_id', $user->id)->exists()) {
            return;
        }

        abort(403);
    }

    private function broadcastSafely(object $event, bool $toOthers = false): void
    {
        try {
            $pending = broadcast($event);
            if ($toOthers) $pending->toOthers();
            unset($pending);
        } catch (\Throwable $exception) {
            \Illuminate\Support\Facades\Log::warning('Order broadcast failed', ['event' => $event::class]);
        }
    }
}
