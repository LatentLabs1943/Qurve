<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Subscription extends Model
{
    protected $fillable = [
        'restaurant_id', 'stripe_subscription_id', 'stripe_price_id',
        'plan', 'status', 'trial_ends_at', 'current_period_end',
    ];

    protected $casts = [
        'trial_ends_at'      => 'datetime',
        'current_period_end' => 'datetime',
    ];

    public function restaurant(): BelongsTo
    {
        return $this->belongsTo(Restaurant::class);
    }
}
