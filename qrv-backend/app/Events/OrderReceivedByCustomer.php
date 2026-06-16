<?php

namespace App\Events;

use App\Models\Order;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class OrderReceivedByCustomer implements ShouldBroadcast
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

// Optimized at 2026-06-16 17:57:41
