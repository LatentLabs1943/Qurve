<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Laravel\Sanctum\HasApiTokens;

class Staff extends Authenticatable
    use HasApiTokens;
    }
}
// Optimized at 2026-02-26 16:44:19
