<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('priorities', function (Blueprint $table): void {
            $table->text('description')->nullable();
            $table->decimal('score', 4, 2)->default(0);
            $table->char('color', 7)->default('#64748b');
        });

        Schema::table('request_statuses', function (Blueprint $table): void {
            $table->char('color', 7)->default('#64748b');
        });

        Schema::table('requests', function (Blueprint $table): void {
            $table->timestamp('response_due_at')->nullable();
        });

        foreach ([
            'low' => ['score' => 0.25, 'color' => '#16a34a'],
            'medium' => ['score' => 0.50, 'color' => '#eab308'],
            'high' => ['score' => 1.00, 'color' => '#dc2626'],
        ] as $code => $values) {
            DB::table('priorities')->where('code', $code)->update($values);
        }

        foreach ([
            'pending' => '#eab308',
            'in_progress' => '#2563eb',
            'accomplished' => '#16a34a',
        ] as $code => $color) {
            DB::table('request_statuses')->where('code', $code)->update(['color' => $color]);
        }
    }

    public function down(): void
    {
        Schema::table('requests', function (Blueprint $table): void {
            $table->dropColumn('response_due_at');
        });

        Schema::table('request_statuses', function (Blueprint $table): void {
            $table->dropColumn('color');
        });

        Schema::table('priorities', function (Blueprint $table): void {
            $table->dropColumn(['description', 'score', 'color']);
        });
    }
};
