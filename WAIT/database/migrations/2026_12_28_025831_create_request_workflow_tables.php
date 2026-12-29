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
        Schema::create('severities', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('code')->unique();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('priorities', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('code')->unique();
            $table->boolean('requires_manager_review')->default(false);
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('request_statuses', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('name');
            $table->boolean('is_terminal')->default(false);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('job_number_sequences', function (Blueprint $table) {
            $table->id();
            $table->date('period_date')->unique();
            $table->unsignedInteger('last_number')->default(0);
            $table->timestamps();
        });

        Schema::create('requests', function (Blueprint $table) {
            $table->id();
            $table->string('job_order_number')->unique();
            $table->foreignId('requester_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('request_type_id')->constrained()->restrictOnDelete();
            $table->foreignId('request_subtype_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('division_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('section_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('severity_id')->constrained()->restrictOnDelete();
            $table->foreignId('selected_priority_id')->constrained('priorities')->restrictOnDelete();
            $table->foreignId('effective_priority_id')->nullable()->constrained('priorities')->restrictOnDelete();
            $table->foreignId('current_status_id')->constrained('request_statuses')->restrictOnDelete();
            $table->string('title');
            $table->text('description');
            $table->string('priority_review_status')->default('not_required');
            $table->foreignId('priority_reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('priority_reviewed_at')->nullable();
            $table->text('priority_review_reason')->nullable();
            $table->timestamp('submitted_at');
            $table->timestamp('assigned_at')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('accomplished_at')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('request_status_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('request_id')->constrained()->cascadeOnDelete();
            $table->foreignId('from_status_id')->nullable()->constrained('request_statuses')->nullOnDelete();
            $table->foreignId('to_status_id')->constrained('request_statuses')->restrictOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('reason')->nullable();
            $table->timestamp('occurred_at');
            $table->timestamps();
        });

        Schema::create('request_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('request_id')->constrained()->cascadeOnDelete();
            $table->foreignId('personnel_profile_id')->constrained()->restrictOnDelete();
            $table->foreignId('assigned_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('assigned_at');
            $table->timestamp('started_at')->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->text('reassignment_reason')->nullable();
            $table->boolean('is_current')->default(true);
            $table->timestamps();
        });

        Schema::create('request_resolutions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('request_id')->unique()->constrained()->cascadeOnDelete();
            $table->foreignId('personnel_profile_id')->constrained()->restrictOnDelete();
            $table->text('resolution_details');
            $table->text('recommendation')->nullable();
            $table->timestamp('completed_at');
            $table->timestamps();
        });

        Schema::create('request_attachments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('request_id')->constrained()->cascadeOnDelete();
            $table->foreignId('uploaded_by')->constrained('users')->restrictOnDelete();
            $table->string('original_name');
            $table->string('disk')->default('local');
            $table->string('storage_path');
            $table->string('mime_type');
            $table->unsignedBigInteger('size');
            $table->string('category')->default('supporting');
            $table->timestamps();
        });

        Schema::create('request_feedback', function (Blueprint $table) {
            $table->id();
            $table->foreignId('request_id')->unique()->constrained()->cascadeOnDelete();
            $table->foreignId('requester_id')->constrained('users')->restrictOnDelete();
            $table->unsignedTinyInteger('rating');
            $table->text('comment')->nullable();
            $table->timestamp('submitted_at');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('request_feedback');
        Schema::dropIfExists('request_attachments');
        Schema::dropIfExists('request_resolutions');
        Schema::dropIfExists('request_assignments');
        Schema::dropIfExists('request_status_histories');
        Schema::dropIfExists('requests');
        Schema::dropIfExists('job_number_sequences');
        Schema::dropIfExists('request_statuses');
        Schema::dropIfExists('priorities');
        Schema::dropIfExists('severities');
    }
};
