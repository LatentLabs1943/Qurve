<?php

namespace Tests\Feature;

use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MenuWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private function fixture(): array
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::create([
            'user_id' => $owner->id,
            'name' => 'Menu Test',
            'slug' => 'menu-test',
            'active' => true,
        ]);
        $category = MenuCategory::create([
            'restaurant_id' => $restaurant->id,
            'name' => 'Old dishes',
            'active' => true,
        ]);
        $item = MenuItem::create([
            'category_id' => $category->id,
            'name' => 'Old soup',
            'price' => 9,
            'available' => true,
        ]);

        return compact('owner', 'restaurant', 'category', 'item');
    }

    private function replacement(Restaurant $restaurant, int $version): array
    {
        return [
            'restaurant_id' => $restaurant->id,
            'menu_version' => $version,
            'categories' => [[
                'name' => 'New dishes',
                'items' => [[
                    'name' => 'New soup',
                    'description' => 'Fresh today',
                    'price' => 12.5,
                    'available' => true,
                ]],
            ]],
        ];
    }

    public function test_owner_loads_current_menu_but_other_owner_cannot(): void
    {
        $fixture = $this->fixture();
        $id = $fixture['restaurant']->id;
        Sanctum::actingAs($fixture['owner']);
        $this->getJson("/api/menu?restaurant_id={$id}")
            ->assertOk()
            ->assertJsonPath('menu_version', 0)
            ->assertJsonPath('categories.0.items.0.name', 'Old soup');

        Sanctum::actingAs(User::factory()->create());
        $this->getJson("/api/menu?restaurant_id={$id}")->assertForbidden();
        $this->postJson('/api/menu/bulk-save', $this->replacement($fixture['restaurant'], 0))->assertForbidden();
    }

    public function test_publishing_archives_old_items_without_erasing_order_history(): void
    {
        $fixture = $this->fixture();
        $table = RestaurantTable::create([
            'restaurant_id' => $fixture['restaurant']->id,
            'number' => 'T1',
            'active' => true,
        ]);
        $order = Order::create([
            'restaurant_id' => $fixture['restaurant']->id,
            'table_id' => $table->id,
            'session_token' => 'menu-test-session',
            'subtotal' => 9,
            'total' => 9,
        ]);
        $orderItem = OrderItem::create([
            'order_id' => $order->id,
            'menu_item_id' => $fixture['item']->id,
            'quantity' => 1,
            'unit_price' => 9,
        ]);
        Sanctum::actingAs($fixture['owner']);

        $this->postJson('/api/menu/bulk-save', $this->replacement($fixture['restaurant'], 0))
            ->assertOk()
            ->assertJsonPath('menu_version', 1)
            ->assertJsonPath('categories.0.items.0.name', 'New soup');
        $this->assertDatabaseHas('order_items', ['id' => $orderItem->id, 'menu_item_id' => $fixture['item']->id]);
        $this->assertSame('Old soup', $orderItem->fresh()->menuItem->name);
        $this->assertDatabaseHas('menu_categories', ['id' => $fixture['category']->id, 'active' => false]);
        $this->assertDatabaseHas('menu_items', ['id' => $fixture['item']->id, 'available' => false]);
        $this->getJson("/api/menu?restaurant_id={$fixture['restaurant']->id}")
            ->assertJsonCount(1, 'categories')
            ->assertJsonPath('categories.0.name', 'New dishes');
    }

    public function test_stale_or_invalid_drafts_cannot_replace_the_live_menu(): void
    {
        $fixture = $this->fixture();
        Sanctum::actingAs($fixture['owner']);
        $payload = $this->replacement($fixture['restaurant'], 0);
        $this->postJson('/api/menu/bulk-save', $payload)->assertOk();
        $this->postJson('/api/menu/bulk-save', $payload)->assertStatus(409)->assertJsonPath('menu_version', 1);
        $this->postJson('/api/menu/bulk-save', [
            'restaurant_id' => $fixture['restaurant']->id,
            'menu_version' => 1,
            'categories' => [],
        ])->assertUnprocessable();
        $this->assertDatabaseHas('restaurants', ['id' => $fixture['restaurant']->id, 'menu_version' => 1]);
        $this->getJson("/api/menu?restaurant_id={$fixture['restaurant']->id}")
            ->assertJsonCount(1, 'categories')
            ->assertJsonPath('categories.0.items.0.name', 'New soup');
    }
}
