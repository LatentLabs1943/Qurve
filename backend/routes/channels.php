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

// Only operators of this order's restaurant can join. Anonymous customers
// use the table-scoped polling endpoint until capability auth is implemented.
Broadcast::channel('orders.{orderId}', function ($user, $orderId) {
    $order = \App\Models\Order::find($orderId);
    if (! $order) {
        return false;
    }

    if ($user instanceof \App\Models\Staff) {
        return $user->active && (int) $user->restaurant_id === (int) $order->restaurant_id;
    }

    return $user instanceof \App\Models\User
        && \App\Models\Restaurant::whereKey($order->restaurant_id)->where('user_id', $user->id)->exists();
}, ['guards' => ['sanctum']]);

// Staff channel for live order queue updates
Broadcast::channel('restaurant.{restaurantId}.orders', function ($user, $restaurantId) {
    if ($user instanceof \App\Models\Staff) {
        return $user->active && (int) $user->restaurant_id === (int) $restaurantId;
    }
    
    if ($user instanceof \App\Models\User) {
        // Owner checking their own restaurant
        $ownsRestaurant = \App\Models\Restaurant::where('id', $restaurantId)->where('user_id', $user->id)->exists();
        return $ownsRestaurant;
    }
    
    return false;
}, ['guards' => ['sanctum']]);
