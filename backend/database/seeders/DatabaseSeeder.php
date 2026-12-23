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
        // Demo credentials must be chosen locally; never publish a known owner password.
        if (! app()->environment('local')) {
            return;
        }

        $email = env('QURVE_DEMO_OWNER_EMAIL');
        $password = env('QURVE_DEMO_OWNER_PASSWORD');
        if (! $email || ! $password) {
            return;
        }
        if (strlen($password) < 12) {
            throw new \InvalidArgumentException('QURVE_DEMO_OWNER_PASSWORD must contain at least 12 characters.');
        }

        $owner = User::firstOrCreate(['email' => $email], [
            'name' => 'Demo Owner',
            'password' => \Illuminate\Support\Facades\Hash::make($password),
        ]);

        \App\Models\Restaurant::firstOrCreate(['slug' => 'qurve-diner'], [
            'user_id' => $owner->id,
            'name' => 'The Great Qurve Diner',
            'description' => 'A demo restaurant for testing.',
            'currency' => 'USD',
        ]);
    }
}
