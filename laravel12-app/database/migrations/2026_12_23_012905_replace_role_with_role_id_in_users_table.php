<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Add the four roles
        foreach (['user', 'manager', 'staff', 'admin'] as $role) {
            DB::table('roles')->insertOrIgnore([
                'name' => $role,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        // Add the new foreign key column
        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('role_id')
                ->nullable()
                ->constrained('roles')
                ->restrictOnDelete();
        });

        // Transfer existing role values to role_id
        DB::table('users')->orderBy('id')->each(function ($user) {
            $roleId = DB::table('roles')
                ->where('name', $user->role)
                ->value('id');

            if (!$roleId) {
                throw new RuntimeException(
                    "Unknown role: {$user->role} for user ID {$user->id}"
                );
            }

            DB::table('users')
                ->where('id', $user->id)
                ->update(['role_id' => $roleId]);
        });

        // Make role_id required
        DB::statement(
            'ALTER TABLE users MODIFY role_id BIGINT UNSIGNED NOT NULL'
        );

        // Remove the old role column
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('role');
        });
    }

    public function down(): void
    {
        // Restore the original role column
        Schema::table('users', function (Blueprint $table) {
            $table->string('role')->nullable();
        });

        // Restore role names from the foreign key
        DB::statement("
            UPDATE users
            INNER JOIN roles ON users.role_id = roles.id
            SET users.role = roles.name
        ");

        // Remove foreign key and role_id
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['role_id']);
            $table->dropColumn('role_id');
        });
    }
};