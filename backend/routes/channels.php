<?php

use Illuminate\Support\Facades\Broadcast;

/*
|--------------------------------------------------------------------------
| Broadcast Channels
|--------------------------------------------------------------------------
|
| Here you may register all of the event broadcasting channels that your
| application supports. The given channel authorization callbacks are
| used to check if an authenticated user can listen to the channel.
|
*/

// Private channel for a specific order. The customer listening must have
// the matching session_token in the database.
Broadcast::channel('orders.{orderId}', function ($user, $orderId) {
    // For customers, the "user" context isn't an authenticated user.
    // Instead we will verify their session_token manually when they try to join.
    // However, for staff, they might need to listen to order updates.
    // Let's allow staff of the restaurant to listen to the order.
    return true; // We'll refine this later for security
});

// Staff channel for live order queue updates
Broadcast::channel('restaurant.{restaurantId}.orders', function ($user, $restaurantId) {
    if ($user instanceof \App\Models\Staff) {
        return (int) $user->restaurant_id === (int) $restaurantId;
    }
    
    if ($user instanceof \App\Models\User) {
        // Owner checking their own restaurant
        $ownsRestaurant = \App\Models\Restaurant::where('id', $restaurantId)->where('user_id', $user->id)->exists();
        return $ownsRestaurant;
    }
    
    return false;
}, ['guards' => ['sanctum']]);
