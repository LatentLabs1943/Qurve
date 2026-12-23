<?php

namespace Tests\Feature;

use App\Models\Restaurant;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OnboardingTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_can_register_and_create_a_restaurant_with_a_safe_url(): void
    {
        $registered = $this->postJson('/api/owner/register', [
            'name' => 'Aster Owner',
            'email' => 'aster@example.test',
            'password' => 'a-long-test-password',
            'password_confirmation' => 'a-long-test-password',
        ])->assertCreated()->assertJsonPath('role', 'owner');

        $this->withToken($registered->json('token'))
            ->postJson('/api/restaurants', ['name' => 'Aster House', 'slug' => 'Aster House'])
            ->assertUnprocessable();

        $this->withToken($registered->json('token'))
            ->postJson('/api/restaurants', ['name' => 'Aster House', 'slug' => 'aster-house'])
            ->assertCreated()->assertJsonPath('slug', 'aster-house');

        $this->assertDatabaseCount('restaurants', 1);
        $this->postJson('/api/owner/login', ['email' => 'aster@example.test', 'password' => 'a-long-test-password'])
            ->assertOk()->assertJsonPath('role', 'owner');
    }

    public function test_staff_login_returns_its_restaurant_route(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::create([
            'user_id' => $owner->id,
            'name' => 'Aster House',
            'slug' => 'aster-house',
            'active' => true,
        ]);
        Staff::create([
            'restaurant_id' => $restaurant->id,
            'name' => 'Aster Staff',
            'email' => 'staff@example.test',
            'password' => 'a-long-test-password',
            'role' => 'waiter',
            'active' => true,
        ]);

        $this->postJson('/api/staff/login', ['email' => 'staff@example.test', 'password' => 'a-long-test-password'])
            ->assertOk()->assertJsonPath('slug', 'aster-house');
    }
}
