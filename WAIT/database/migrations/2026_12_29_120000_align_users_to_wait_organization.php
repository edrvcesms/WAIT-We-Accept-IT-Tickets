<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropUnique(['employee_id']);
            $table->dropColumn(['employee_id', 'department']);
        });

        Schema::table('personnel_profiles', function (Blueprint $table): void {
            $table->dropUnique(['employee_number']);
            $table->dropColumn('employee_number');
        });

        Schema::table('permissions', function (Blueprint $table): void {
            $table->dropColumn(['module', 'description']);
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->foreignId('division_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('section_id')->nullable()->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropForeign(['division_id']);
            $table->dropForeign(['section_id']);
            $table->dropColumn(['division_id', 'section_id']);
            $table->string('employee_id', 30)->nullable()->unique();
            $table->string('department', 150)->nullable();
        });

        Schema::table('personnel_profiles', function (Blueprint $table): void {
            $table->string('employee_number')->nullable()->unique();
        });

        Schema::table('permissions', function (Blueprint $table): void {
            $table->string('module')->nullable();
            $table->string('description')->nullable();
        });
    }
};
