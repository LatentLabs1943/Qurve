<?php

namespace App\Events;

use App\Models\Order;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class OrderReceivedByCustomer implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public $order;

    public function __construct(Order $order)
    {
        $this->order = $order->load(['table']);
    }

    public function broadcastOn(): array
    {
        // Notify the restaurant's staff channel
        return [
            new PrivateChannel('restaurant.' . $this->order->restaurant_id . '.orders'),
        ];
    }

    public function broadcastAs(): string
    {
        return 'OrderReceivedByCustomer';
    }
}
