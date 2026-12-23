<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // This filename now reflects dependency order. Existing databases may
        // already have the table under the original migration filename.
        if (Schema::hasTable('restaurant_tables')) {
            return;
        }

        Schema::create('restaurant_tables', function (Blueprint $table) {
            $table->id();
            $table->foreignId('restaurant_id')->constrained()->cascadeOnDelete();
            $table->string('number'); // e.g. "1", "A3", "Bar"
            $table->string('label')->nullable(); // friendly label
            $table->string('qr_token')->unique(); // baked into QR URL
            $table->boolean('active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('restaurant_tables');
    }
};
