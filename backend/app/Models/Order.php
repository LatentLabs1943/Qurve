<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Order extends Model
{
    protected $fillable = [
        'restaurant_id', 'table_id', 'guest_device_id', 'session_token', 'customer_name',
        'status', 'received_at', 'payment_status', 'payment_method',
        'subtotal', 'tip_amount', 'total', 'notes',
    ];

    protected $casts = [
        'subtotal'    => 'decimal:2',
        'tip_amount'  => 'decimal:2',
        'total'       => 'decimal:2',
        'received_at' => 'datetime',
    ];

    public function restaurant(): BelongsTo
    {
        return $this->belongsTo(Restaurant::class);
    }

    public function table(): BelongsTo
    {
        return $this->belongsTo(RestaurantTable::class, 'table_id');
    }
    public function guestDevice(): BelongsTo
    {
        return $this->belongsTo(GuestDevice::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function payment(): HasOne
    {
        return $this->hasOne(Payment::class);
    }
}
