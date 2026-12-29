<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('employee_id', 30)->nullable()->unique();
            $table->string('first_name', 80)->nullable();
            $table->string('middle_name', 80)->nullable();
            $table->string('last_name', 80)->nullable();
            $table->string('department', 150)->nullable();
            $table->boolean('is_active')->default(true);
        });

        Schema::table('roles', function (Blueprint $table): void {
            $table->string('description')->nullable();
        });

        Schema::table('permissions', function (Blueprint $table): void {
            $table->string('module')->nullable();
            $table->string('description')->nullable();
        });

        Schema::create('system_settings', function (Blueprint $table): void {
            $table->string('key')->primary();
            $table->json('value')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('system_settings');

        Schema::table('permissions', function (Blueprint $table): void {
            $table->dropColumn(['module', 'description']);
        });

        Schema::table('roles', function (Blueprint $table): void {
            $table->dropColumn('description');
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->dropUnique(['employee_id']);
            $table->dropColumn(['employee_id', 'first_name', 'middle_name', 'last_name', 'department', 'is_active']);
        });
    }
};
