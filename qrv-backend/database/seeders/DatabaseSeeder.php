<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // User::factory(10)->create();

        $admin = User::create([
            'name' => 'Super Admin',
            'email' => 'admin@qurve.com',
            'password' => \Illuminate\Support\Facades\Hash::make('password'),
        ]);

        \App\Models\Restaurant::create([
            'user_id' => $admin->id,
            'name' => 'The Great Qurve Diner',
            'slug' => 'qurve-diner',
            'description' => 'A demo restaurant for testing.',
            'currency' => 'USD',
        ]);
    }
}

// Optimized at 2026-05-18 11:40:06
