<?php

namespace App\Events;

use App\Models\Order;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class OrderStatusUpdated implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public $order;

    public function __construct(Order $order)
    {
        $this->order = $order->load(['table', 'items.menuItem']);
    }

    public function broadcastOn(): array
    {
        return [
            // Alert staff
            new PrivateChannel('restaurant.' . $this->order->restaurant_id . '.orders'),
            // Alert the specific customer tracking their order
            new PrivateChannel('orders.' . $this->order->id),
        ];
    }
}

// Optimized at 2026-04-21 10:54:21
