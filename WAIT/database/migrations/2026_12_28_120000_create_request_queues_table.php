<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('request_queues', function (Blueprint $table) {
            $table->id();
            $table->foreignId('request_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('status')->default('waiting');
            $table->unsignedInteger('queue_position')->nullable();
            $table->string('reason')->nullable();
            $table->timestamp('entered_at');
            $table->timestamp('processed_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'entered_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('request_queues');
    }
};
