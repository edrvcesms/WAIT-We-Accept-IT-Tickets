<?php

namespace Tests\Feature;

use App\Models\Division;
use App\Models\PersonnelProfile;
use App\Models\Priority;
use App\Models\RequestAssignment;
use App\Models\RequestStatus;
use App\Models\RequestType;
use App\Models\Section;
use App\Models\ServiceRequest;
use App\Models\Severity;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RequesteeActionsTest extends TestCase
{
    use RefreshDatabase;

    public function test_requestee_can_rate_an_accomplished_request(): void
    {
        $this->seed();
        $requestee = User::query()->where('email', 'requestee@example.com')->firstOrFail();
        $request = $this->createRequest($requestee, 'JON-FEEDBACK-001', 'accomplished', now()->subDay());

        Sanctum::actingAs($requestee);

        $this->postJson("/api/v1/requests/{$request->id}/feedback", [
            'rating' => 5,
            'comment' => 'The issue was resolved promptly.',
        ])->assertCreated()->assertJsonPath('data.rating', 5);

        $this->assertDatabaseHas('request_feedback', [
            'request_id' => $request->id,
            'requester_id' => $requestee->id,
            'rating' => 5,
            'comment' => 'The issue was resolved promptly.',
        ]);
    }

    public function test_follow_up_is_limited_to_old_open_requests_with_an_assignee(): void
    {
        $this->seed();
        $requestee = User::query()->where('email', 'requestee@example.com')->firstOrFail();
        $personnel = User::query()->where('email', 'network.personnel@example.com')->firstOrFail();
        $profile = PersonnelProfile::query()->where('user_id', $personnel->id)->firstOrFail();
        $oldAssignedRequest = $this->createRequest($requestee, 'JON-FOLLOWUP-001', 'in_progress', now()->subHours(9));
        $this->createRequest($requestee, 'JON-FOLLOWUP-002', 'pending', now()->subHours(9));
        $recentRequest = $this->createRequest($requestee, 'JON-FOLLOWUP-003', 'in_progress', now()->subHours(7));

        RequestAssignment::query()->create([
            'request_id' => $oldAssignedRequest->id,
            'personnel_profile_id' => $profile->id,
            'assigned_by' => $requestee->id,
            'assigned_at' => now()->subHours(8),
            'started_at' => now()->subHours(8),
            'is_current' => true,
        ]);
        RequestAssignment::query()->create([
            'request_id' => $recentRequest->id,
            'personnel_profile_id' => $profile->id,
            'assigned_by' => $requestee->id,
            'assigned_at' => now()->subHours(6),
            'started_at' => now()->subHours(6),
            'is_current' => true,
        ]);

        Sanctum::actingAs($requestee);

        $this->postJson("/api/v1/requests/{$oldAssignedRequest->id}/followups", [])
            ->assertCreated()
            ->assertJsonPath('data.personnel_profile_id', $profile->id);
        $this->postJson("/api/v1/requests/{$oldAssignedRequest->id}/followups", [])->assertConflict();
        $this->postJson("/api/v1/requests/{$recentRequest->id}/followups", [])->assertConflict();
        $this->postJson("/api/v1/requests/{$this->createRequest($requestee, 'JON-FOLLOWUP-004', 'pending', now()->subHours(9))->id}/followups", [])->assertConflict();

        $this->assertDatabaseHas('notifications', [
            'recipient_id' => $personnel->id,
            'type' => 'request.followup',
            'message' => 'The requestee is following up on this unattended request.',
            'subject_id' => $oldAssignedRequest->id,
        ]);
    }

    private function createRequest(User $requester, string $jobNumber, string $status, $submittedAt): ServiceRequest
    {
        return ServiceRequest::query()->create([
            'job_order_number' => $jobNumber,
            'requester_id' => $requester->id,
            'requester_name' => $requester->name,
            'requester_email' => $requester->email,
            'request_type_id' => RequestType::query()->where('code', 'network')->firstOrFail()->id,
            'division_id' => Division::query()->where('code', 'RND')->firstOrFail()->id,
            'section_id' => Section::query()->where('code', 'IT')->firstOrFail()->id,
            'severity_id' => Severity::query()->where('code', 'low')->firstOrFail()->id,
            'selected_priority_id' => Priority::query()->where('code', 'low')->firstOrFail()->id,
            'effective_priority_id' => Priority::query()->where('code', 'low')->firstOrFail()->id,
            'current_status_id' => RequestStatus::query()->where('code', $status)->firstOrFail()->id,
            'description' => 'The network connection is unavailable.',
            'priority_review_status' => 'not_required',
            'submitted_at' => $submittedAt,
            'started_at' => $status === 'in_progress' ? $submittedAt->copy()->addHour() : null,
            'accomplished_at' => $status === 'accomplished' ? $submittedAt->copy()->addHour() : null,
        ]);
    }
}
