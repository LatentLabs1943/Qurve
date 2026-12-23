<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SeedSafetyTest extends TestCase
{
    use RefreshDatabase;

    public function test_default_seed_does_not_create_a_known_owner_account(): void
    {
        $this->seed();

        $this->assertDatabaseCount('users', 0);
        $this->assertDatabaseCount('restaurants', 0);
    }
}
