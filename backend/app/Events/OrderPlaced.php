<?php

namespace App\Events;

use App\Models\Order;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class OrderPlaced implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public $order;

    public function __construct(Order $order)
    {
        // Load relationships so frontend has the data immediately
        $this->order = $order->load(['table', 'items.menuItem']);
    }

    public function broadcastOn(): array
    {
        // Staff channel for this restaurant
        return [
            new PrivateChannel('restaurant.' . $this->order->restaurant_id . '.orders'),
        ];
    }
}
