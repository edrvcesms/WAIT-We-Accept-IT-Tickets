<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        foreach (['ticket_categories', 'ticket_priorities', 'ticket_statuses'] as $name) {
            Schema::create($name, function (Blueprint $t) use ($name) {
                $t->id();
                $t->string('name', 80)->unique();
                $t->string('description')->nullable();
                if ($name === 'ticket_priorities') $t->decimal('score', 5, 2);
                if ($name !== 'ticket_categories') $t->string('color', 7)->default('#2563eb');
                if ($name === 'ticket_statuses') {
                    $t->string('type', 20);
                    $t->boolean('is_system')->default(false);
                }
                $t->boolean('is_active')->default(true);
                $t->timestamps();
            });
        }

        Schema::create('system_settings', function (Blueprint $t) {
            $t->string('key')->primary();
            $t->json('value')->nullable();
        });

        // Nullable, so existing tickets and workflow are unaffected
        Schema::table('tickets', function (Blueprint $t) {
            $t->foreignId('category_id')->nullable()->constrained('ticket_categories')->restrictOnDelete();
            $t->foreignId('priority_id')->nullable()->constrained('ticket_priorities')->restrictOnDelete();
            $t->foreignId('status_id')->nullable()->constrained('ticket_statuses')->restrictOnDelete();
        });

        $now = ['created_at' => now(), 'updated_at' => now()];
        foreach (['IT Support', 'Hardware', 'Software', 'Network Connectivity', 'Account Access', 'Other Requests'] as $n) {
            DB::table('ticket_categories')->insert(['name' => $n] + $now);
        }
        foreach (['Critical' => 1, 'High' => .75, 'Medium' => .5, 'Low' => .25, 'Very Low' => .1] as $n => $score) {
            DB::table('ticket_priorities')->insert(['name' => $n, 'score' => $score] + $now);
        }
        foreach (['Open' => 'open', 'Pending' => 'waiting', 'In Progress' => 'active', 'On Hold' => 'waiting', 'Resolved' => 'completed', 'Closed' => 'completed', 'Rejected' => 'cancelled'] as $n => $type) {
            DB::table('ticket_statuses')->insert(['name' => $n, 'type' => $type, 'is_system' => in_array($n, ['Open', 'Resolved', 'Closed'])] + $now);
        }
    }

    public function down(): void
    {
        Schema::table('tickets', function (Blueprint $t) {
            foreach (['category_id', 'priority_id', 'status_id'] as $c) $t->dropConstrainedForeignId($c);
        });
        foreach (['system_settings', 'ticket_categories', 'ticket_priorities', 'ticket_statuses'] as $n) Schema::dropIfExists($n);
    }
};