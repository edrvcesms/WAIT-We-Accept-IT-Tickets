<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('divisions', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('code')->unique();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('sections', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('code')->unique();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('section_division', function (Blueprint $table) {
            $table->foreignId('section_id')->constrained()->cascadeOnDelete();
            $table->foreignId('division_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->primary(['section_id', 'division_id']);
        });

        Schema::create('user_sections', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('section_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->primary(['user_id', 'section_id']);
        });

        Schema::create('request_types', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('code')->unique();
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('request_subtypes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('request_type_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('code');
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->unique(['request_type_id', 'code']);
        });

        Schema::create('personnel_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('employee_number')->nullable()->unique();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('personnel_expertise', function (Blueprint $table) {
            $table->id();
            $table->foreignId('personnel_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('request_type_id')->constrained()->cascadeOnDelete();
            $table->foreignId('request_subtype_id')->nullable()->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['personnel_profile_id', 'request_type_id', 'request_subtype_id'], 'personnel_expertise_unique');
        });

        Schema::create('personnel_availability', function (Blueprint $table) {
            $table->id();
            $table->foreignId('personnel_profile_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('status')->default('unavailable');
            $table->string('reason')->nullable();
            $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('changed_at');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('personnel_availability');
        Schema::dropIfExists('personnel_expertise');
        Schema::dropIfExists('personnel_profiles');
        Schema::dropIfExists('request_subtypes');
        Schema::dropIfExists('request_types');
        Schema::dropIfExists('user_sections');
        Schema::dropIfExists('section_division');
        Schema::dropIfExists('sections');
        Schema::dropIfExists('divisions');
    }
};
