<?php

namespace Tests\Feature;

use App\Models\MenuCategory;
use App\Models\GuestDevice;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Event;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RestaurantBoundaryTest extends TestCase
{
    use RefreshDatabase;

    private function restaurantFixture(string $slug): array
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::create([
            'user_id' => $owner->id,
            'name' => $slug,
            'slug' => $slug,
            'active' => true,
        ]);
        $table = RestaurantTable::create([
            'restaurant_id' => $restaurant->id,
            'number' => 'T1',
            'active' => true,
        ]);
        $category = MenuCategory::create([
            'restaurant_id' => $restaurant->id,
            'name' => 'Mains',
            'display_order' => 0,
            'active' => true,
        ]);
        $item = MenuItem::create([
            'category_id' => $category->id,
            'name' => 'Soup',
            'price' => 12.00,
            'available' => true,
        ]);

        return compact('owner', 'restaurant', 'table', 'category', 'item');
    }

    private function orderFor(array $fixture): Order
    {
        $order = Order::create([
            'restaurant_id' => $fixture['restaurant']->id,
            'table_id' => $fixture['table']->id,
            'session_token' => 'test-session-'. $fixture['restaurant']->id,
            'subtotal' => 12,
            'total' => 12,
        ]);
        OrderItem::create([
            'order_id' => $order->id,
            'menu_item_id' => $fixture['item']->id,
            'quantity' => 1,
            'unit_price' => 12,
        ]);

        return $order;
    }

    public function test_public_order_rejects_another_restaurants_item(): void
    {
        $first = $this->restaurantFixture('first');
        $second = $this->restaurantFixture('second');

        $this->postJson("/api/r/first/{$first['table']->qr_token}/order", [
            'items' => [['menu_item_id' => $second['item']->id, 'quantity' => 1]],
        ])->assertUnprocessable()->assertJsonValidationErrors('items');

        $this->assertDatabaseCount('orders', 0);
    }

    public function test_public_order_accepts_an_available_item_from_the_scanned_restaurant(): void
    {
        $fixture = $this->restaurantFixture('first');

        $this->postJson("/api/r/first/{$fixture['table']->qr_token}/order", [
            'items' => [['menu_item_id' => $fixture['item']->id, 'quantity' => 2]],
        ])->assertCreated()->assertJsonStructure(['order_id']);

        $this->assertDatabaseHas('orders', [
            'restaurant_id' => $fixture['restaurant']->id,
            'table_id' => $fixture['table']->id,
            'subtotal' => 24,
        ]);
    }

    public function test_public_order_rejects_unavailable_item_and_closed_table(): void
    {
        $fixture = $this->restaurantFixture('first');
        $fixture['item']->update(['available' => false]);
        $url = "/api/r/first/{$fixture['table']->qr_token}/order";

        $this->postJson($url, ['items' => [['menu_item_id' => $fixture['item']->id, 'quantity' => 1]]])
            ->assertUnprocessable()->assertJsonValidationErrors('items');

        $fixture['table']->update(['active' => false]);
        $this->getJson("/api/r/first/{$fixture['table']->qr_token}")->assertNotFound();
        $this->postJson($url, ['items' => [['menu_item_id' => $fixture['item']->id, 'quantity' => 1]]])
            ->assertNotFound();
        $this->assertDatabaseCount('orders', 0);
    }

    public function test_staff_cannot_change_another_restaurants_order_or_payment(): void
    {
        $first = $this->restaurantFixture('first');
        $second = $this->restaurantFixture('second');
        $staff = Staff::create([
            'restaurant_id' => $first['restaurant']->id,
            'name' => 'Waiter',
            'email' => 'waiter@example.test',
            'password' => 'test-password',
            'role' => 'waiter',
            'active' => true,
        ]);
        $order = $this->orderFor($second);
        Sanctum::actingAs($staff);

        $this->patchJson("/api/orders/{$order->id}", ['status' => 'in_progress'])->assertForbidden();
        $this->patchJson("/api/orders/{$order->id}/items/{$order->items->first()->id}", ['status' => 'done'])->assertForbidden();
        $this->postJson("/api/owner/orders/{$order->id}/mark-paid")->assertForbidden();
        $this->assertDatabaseHas('orders', ['id' => $order->id, 'status' => 'placed', 'payment_status' => 'unpaid']);
    }

    public function test_staff_can_update_an_order_in_their_own_restaurant(): void
    {
        $fixture = $this->restaurantFixture('first');
        $staff = Staff::create([
            'restaurant_id' => $fixture['restaurant']->id,
            'name' => 'Waiter',
            'email' => 'waiter@example.test',
            'password' => 'test-password',
            'role' => 'waiter',
            'active' => true,
        ]);
        $order = $this->orderFor($fixture);
        Sanctum::actingAs($staff);

        $this->patchJson("/api/orders/{$order->id}", ['status' => 'in_progress'])->assertOk();
        $this->assertDatabaseHas('orders', ['id' => $order->id, 'status' => 'in_progress']);
    }

    public function test_order_moves_forward_only_after_items_are_done(): void
    {
        $fixture = $this->restaurantFixture('first');
        $order = $this->orderFor($fixture);
        Sanctum::actingAs($fixture['owner']);

        $url = "/api/orders/{$order->id}";
        $this->patchJson($url, ['status' => 'ready'])->assertStatus(409);
        $this->patchJson($url, ['status' => 'in_progress'])->assertOk();
        $this->patchJson($url, ['status' => 'ready'])->assertUnprocessable();
        $order->items()->update(['status' => 'done']);
        $this->patchJson($url, ['status' => 'ready'])->assertOk();
        $this->patchJson($url, ['status' => 'placed'])->assertStatus(409);
        $this->patchJson($url, ['status' => 'delivered'])->assertOk();
        $this->patchJson($url, ['status' => 'cancelled'])->assertStatus(409);
        $this->assertDatabaseHas('orders', ['id' => $order->id, 'status' => 'delivered']);
    }

    public function test_items_only_advance_while_order_is_in_progress(): void
    {
        $fixture = $this->restaurantFixture('first');
        $order = $this->orderFor($fixture);
        $item = $order->items->first();
        Sanctum::actingAs($fixture['owner']);

        $url = "/api/orders/{$order->id}/items/{$item->id}";
        $this->patchJson($url, ['status' => 'preparing'])->assertStatus(409);
        $this->patchJson("/api/orders/{$order->id}", ['status' => 'in_progress'])->assertOk();
        $this->patchJson($url, ['status' => 'done'])->assertStatus(409);
        $this->patchJson($url, ['status' => 'preparing'])->assertOk();
        $this->patchJson($url, ['status' => 'done'])->assertOk();
        $this->patchJson($url, ['status' => 'pending'])->assertStatus(409);
        $this->assertDatabaseHas('order_items', ['id' => $item->id, 'status' => 'done']);
    }

    public function test_guest_confirms_receipt_only_after_delivery(): void
    {
        $fixture = $this->restaurantFixture('first');
        $order = $this->orderFor($fixture);
        $url = "/api/r/first/orders/{$order->id}/received";
        $payload = ['session_token' => $order->session_token];

        $this->postJson($url, $payload)->assertStatus(409);
        $this->assertDatabaseHas('orders', ['id' => $order->id, 'received_at' => null]);

        $order->update(['status' => 'delivered']);
        $this->postJson($url, $payload)->assertOk()->assertJsonPath('message', 'Receipt confirmed');
        $receivedAt = $order->fresh()->received_at;
        $this->assertNotNull($receivedAt);
        $this->postJson($url, $payload)->assertOk()->assertJsonPath('message', 'Receipt already confirmed');
        $this->assertEquals($receivedAt, $order->fresh()->received_at);
    }

    public function test_staff_order_list_is_scoped_to_their_restaurant(): void
    {
        $first = $this->restaurantFixture('first');
        $second = $this->restaurantFixture('second');
        $ownOrder = $this->orderFor($first);
        $this->orderFor($second);
        $staff = Staff::create([
            'restaurant_id' => $first['restaurant']->id,
            'name' => 'Waiter',
            'email' => 'waiter@example.test',
            'password' => 'test-password',
            'role' => 'waiter',
            'active' => true,
        ]);
        Sanctum::actingAs($staff);

        $this->getJson('/api/orders')->assertOk()->assertJsonCount(1)
            ->assertJsonPath('0.id', $ownOrder->id);
    }

    public function test_cash_payment_cannot_be_labeled_as_provider_confirmed(): void
    {
        $fixture = $this->restaurantFixture('first');
        $order = $this->orderFor($fixture);
        Sanctum::actingAs($fixture['owner']);

        $this->postJson("/api/owner/orders/{$order->id}/mark-paid", ['payment_method' => 'stripe'])
            ->assertUnprocessable()->assertJsonValidationErrors('payment_method');
        $this->assertDatabaseHas('orders', ['id' => $order->id, 'payment_status' => 'unpaid']);
    }

    public function test_order_update_succeeds_when_realtime_dispatch_fails(): void
    {
        $fixture = $this->restaurantFixture('first');
        $order = $this->orderFor($fixture);
        Sanctum::actingAs($fixture['owner']);
        Event::listen(\App\Events\OrderStatusUpdated::class, function () {
            throw new \RuntimeException('Simulated realtime outage');
        });

        $this->patchJson("/api/orders/{$order->id}", ['status' => 'in_progress'])->assertOk();
        $this->assertDatabaseHas('orders', ['id' => $order->id, 'status' => 'in_progress']);
    }

    public function test_guest_and_operator_complete_a_scanned_table_order(): void
    {
        $fixture = $this->restaurantFixture('first');
        $base = "/api/r/first/{$fixture['table']->qr_token}";
        $placed = $this->postJson("{$base}/order", [
            'items' => [['menu_item_id' => $fixture['item']->id, 'quantity' => 2]],
        ])->assertCreated();
        $orderId = $placed->json('order_id');
        $guestCookie = collect($placed->headers->getCookies())->first(fn ($cookie) => $cookie->getName() === 'qurve_guest_device');
        $this->assertNotNull($guestCookie);
        $this->assertSame(GuestDevice::firstOrFail()->token_hash, hash('sha256', $guestCookie->getValue()));
        $this->assertEquals(GuestDevice::firstOrFail()->id, Order::findOrFail($orderId)->guest_device_id);
        $this->withCredentials()->withUnencryptedCookie('qurve_guest_device', $guestCookie->getValue());

        $this->getJson("{$base}/orders/{$orderId}/status")
            ->assertOk()->assertJsonPath('status', 'placed')->assertJsonPath('total', '24.00');
        Sanctum::actingAs($fixture['owner']);
        $this->patchJson("/api/orders/{$orderId}", ['status' => 'in_progress'])->assertOk();
        $itemId = Order::findOrFail($orderId)->items()->value('id');
        $this->patchJson("/api/orders/{$orderId}/items/{$itemId}", ['status' => 'preparing'])->assertOk();
        $this->patchJson("/api/orders/{$orderId}/items/{$itemId}", ['status' => 'done'])->assertOk();
        $this->patchJson("/api/orders/{$orderId}", ['status' => 'ready'])->assertOk();
        $this->patchJson("/api/orders/{$orderId}", ['status' => 'delivered'])->assertOk();
        $this->postJson("{$base}/orders/{$orderId}/received")->assertOk();
        $this->postJson("/api/owner/orders/{$orderId}/mark-paid", ['payment_method' => 'cash'])->assertOk();
        $this->getJson("{$base}/orders/{$orderId}/status")
            ->assertOk()->assertJsonPath('status', 'delivered')->assertJsonPath('payment_status', 'paid');
        $this->assertNotNull(Order::findOrFail($orderId)->received_at);
    }

    public function test_staff_cannot_use_owner_management_routes(): void
    {
        $fixture = $this->restaurantFixture('first');
        $staff = Staff::create([
            'restaurant_id' => $fixture['restaurant']->id,
            'name' => 'Waiter',
            'email' => 'waiter@example.test',
            'password' => 'test-password',
            'role' => 'waiter',
            'active' => true,
        ]);
        Sanctum::actingAs($staff);

        $this->getJson('/api/restaurants')->assertForbidden();
        $this->getJson('/api/owner/orders')->assertForbidden();
        $this->postJson('/api/restaurants', ['name' => 'Intruder', 'slug' => 'intruder'])->assertForbidden();
    }

    public function test_disabled_staff_token_cannot_read_orders(): void
    {
        $fixture = $this->restaurantFixture('first');
        $staff = Staff::create([
            'restaurant_id' => $fixture['restaurant']->id,
            'name' => 'Waiter',
            'email' => 'waiter@example.test',
            'password' => 'test-password',
            'role' => 'waiter',
            'active' => false,
        ]);
        Sanctum::actingAs($staff);

        $this->getJson('/api/orders')->assertForbidden();
    }

    public function test_private_order_channels_reject_other_restaurants_and_disabled_staff(): void
    {
        $first = $this->restaurantFixture('first');
        $second = $this->restaurantFixture('second');
        $order = $this->orderFor($second);
        $staff = Staff::create([
            'restaurant_id' => $first['restaurant']->id,
            'name' => 'Waiter',
            'email' => 'waiter@example.test',
            'password' => 'test-password',
            'role' => 'waiter',
            'active' => true,
        ]);
        $channels = Broadcast::connection()->getChannels();
        $orderAccess = $channels->get('orders.{orderId}');
        $restaurantAccess = $channels->get('restaurant.{restaurantId}.orders');

        $this->assertIsCallable($orderAccess);
        $this->assertIsCallable($restaurantAccess);
        $this->assertFalse($orderAccess($staff, $order->id));
        $this->assertFalse($orderAccess($first['owner'], $order->id));
        $this->assertTrue($orderAccess($second['owner'], $order->id));
        $this->assertTrue($restaurantAccess($staff, $first['restaurant']->id));
        $this->assertFalse($restaurantAccess($staff, $second['restaurant']->id));

        $staff->update(['active' => false]);
        $this->assertFalse($restaurantAccess($staff, $first['restaurant']->id));
    }

    public function test_owner_update_cannot_change_subscription_or_ownership(): void
    {
        $first = $this->restaurantFixture('first');
        $second = $this->restaurantFixture('second');
        Sanctum::actingAs($first['owner']);

        $this->patchJson("/api/restaurants/{$first['restaurant']->id}", [
            'name' => 'Renamed',
            'user_id' => $second['owner']->id,
            'subscription_status' => 'active',
            'active' => false,
        ])->assertOk();

        $this->assertDatabaseHas('restaurants', [
            'id' => $first['restaurant']->id,
            'name' => 'Renamed',
            'user_id' => $first['owner']->id,
            'subscription_status' => 'trial',
            'active' => true,
        ]);
    }

    public function test_owner_cannot_choose_a_guessable_table_token_or_inactive_state(): void
    {
        $fixture = $this->restaurantFixture('first');
        Sanctum::actingAs($fixture['owner']);

        $response = $this->postJson('/api/tables', [
            'restaurant_id' => $fixture['restaurant']->id,
            'number' => 'T2',
            'qr_token' => 'public-guessable-token',
            'active' => false,
        ])->assertCreated();

        $this->assertNotEquals('public-guessable-token', $response->json('qr_token'));
        $this->assertTrue($response->json('active'));
    }
}
