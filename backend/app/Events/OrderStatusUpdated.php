<?php

namespace App\Events;

use App\Models\Order;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class OrderStatusUpdated implements ShouldBroadcastNow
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
