<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Last job order number used in each year
        Schema::create('job_order_counters', function (Blueprint $table) {
            $table->unsignedSmallInteger('year')->primary();
            $table->unsignedInteger('last_number')->default(0);
        });

        Schema::create('tickets', function (Blueprint $table) {
            $table->id();
            $table->string('job_order_no')->unique();
            $table->foreignId('user_id')->constrained();
            $table->string('section');
            $table->json('types');
            $table->string('other_type')->nullable();
            $table->text('description');

            // Filled in later by the dispatcher and staff
            $table->foreignId('assigned_to')->nullable()->constrained('users');
            $table->timestamp('received_at')->nullable();
            $table->text('work_completed')->nullable();
            $table->text('recommendation')->nullable();
            $table->timestamp('acted_at')->nullable();
            $table->timestamp('accomplished_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tickets');
        Schema::dropIfExists('job_order_counters');
    }
};