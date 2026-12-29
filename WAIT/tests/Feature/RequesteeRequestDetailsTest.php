<?php

namespace Tests\Feature;

use App\Models\Division;
use App\Models\Priority;
use App\Models\RequestAssignment;
use App\Models\RequestAttachment;
use App\Models\RequestResolution;
use App\Models\RequestStatus;
use App\Models\RequestType;
use App\Models\Section;
use App\Models\ServiceRequest;
use App\Models\Severity;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RequesteeRequestDetailsTest extends TestCase
{
    use RefreshDatabase;

    public function test_requestee_can_search_own_requests_without_exposing_other_requesters(): void
    {
        $this->seed();
        $requestee = User::query()->where('email', 'requestee@example.com')->firstOrFail();
        $otherRequestee = User::query()->where('email', 'maria.requestee@example.com')->firstOrFail();

        $this->createRequest($requestee, 'JON-SEARCH-001', 'Wi-Fi access is unavailable.');
        $this->createRequest($otherRequestee, 'JON-SEARCH-002', 'Wi-Fi access is unavailable.');

        Sanctum::actingAs($requestee);

        $this->getJson('/api/v1/requests?search=JON-SEARCH')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.job_order_number', 'JON-SEARCH-001');

        $this->getJson('/api/v1/requests?search=JON-SEARCH-002')
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_requestee_can_filter_history_by_organization_type_severity_and_period(): void
    {
        $this->seed();
        $requestee = User::query()->where('email', 'requestee@example.com')->firstOrFail();
        $division = Division::query()->where('code', 'RND')->firstOrFail();
        $section = Section::query()->where('code', 'IT')->firstOrFail();
        $type = RequestType::query()->where('code', 'network')->firstOrFail();
        $severity = Severity::query()->where('code', 'low')->firstOrFail();

        $recentRequest = $this->createRequest($requestee, 'JON-FILTER-001', 'Wi-Fi access is unavailable.');
        $olderRequest = $this->createRequest($requestee, 'JON-FILTER-002', 'Wi-Fi access is unavailable.');
        foreach ([$recentRequest, $olderRequest] as $request) {
            $request->update([
                'division_id' => $division->id,
                'section_id' => $section->id,
                'request_type_id' => $type->id,
                'severity_id' => $severity->id,
            ]);
        }
        $olderRequest->update(['submitted_at' => now()->subDays(10)]);

        Sanctum::actingAs($requestee);

        $this->getJson('/api/v1/requests?'.http_build_query([
            'division_id' => $division->id,
            'section_id' => $section->id,
            'request_type_id' => $type->id,
            'severity_id' => $severity->id,
            'period' => 'weekly',
        ]))
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.job_order_number', 'JON-FILTER-001');
    }

    public function test_request_history_rejects_invalid_page_sizes(): void
    {
        $this->seed();
        Sanctum::actingAs(User::query()->where('email', 'requestee@example.com')->firstOrFail());

        $this->getJson('/api/v1/requests?per_page=0')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['per_page']);

        $this->getJson('/api/v1/requests?per_page=101')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['per_page']);
    }

    public function test_requestee_can_view_timeline_resolution_and_download_owned_attachment(): void
    {
        Storage::fake('local');
        $this->seed();
        $requestee = User::query()->where('email', 'requestee@example.com')->firstOrFail();
        $personnel = User::query()->where('email', 'network.personnel@example.com')->firstOrFail();
        $request = $this->createRequest($requestee, 'JON-DETAIL-001', 'Wi-Fi access is unavailable.');
        $profile = $personnel->personnelProfile()->firstOrFail();
        $startedAt = now()->subHour();
        $accomplishedAt = now();

        $request->update([
            'current_status_id' => RequestStatus::query()->where('code', 'accomplished')->firstOrFail()->id,
            'started_at' => $startedAt,
            'accomplished_at' => $accomplishedAt,
        ]);
        RequestAssignment::query()->create([
            'request_id' => $request->id,
            'personnel_profile_id' => $profile->id,
            'assigned_by' => $personnel->id,
            'assigned_at' => $startedAt,
            'started_at' => $startedAt,
            'ended_at' => $accomplishedAt,
            'is_current' => false,
        ]);
        RequestResolution::query()->create([
            'request_id' => $request->id,
            'personnel_profile_id' => $profile->id,
            'resolution_details' => 'Restored network connectivity.',
            'recommendation' => 'Monitor the access point.',
            'completed_at' => $accomplishedAt,
        ]);

        $path = "request-attachments/{$request->id}/evidence.txt";
        Storage::disk('local')->put($path, 'connection verified');
        $attachment = RequestAttachment::query()->create([
            'request_id' => $request->id,
            'uploaded_by' => $personnel->id,
            'original_name' => 'evidence.txt',
            'disk' => 'local',
            'storage_path' => $path,
            'mime_type' => 'text/plain',
            'size' => 19,
            'category' => 'completion',
        ]);

        Sanctum::actingAs($requestee);

        $response = $this->getJson("/api/v1/requests/{$request->id}")
            ->assertOk()
            ->assertJsonPath('data.status.code', 'accomplished')
            ->assertJsonPath('data.resolution.resolution_details', 'Restored network connectivity.')
            ->assertJsonPath('data.resolution.personnel_profile.user.name', 'Network Personnel')
            ->assertJsonPath('data.attachments.0.original_name', 'evidence.txt');

        $this->assertNotEmpty($response->json('data.started_at'));
        $this->assertNotEmpty($response->json('data.accomplished_at'));
        $this->assertArrayNotHasKey('storage_path', $response->json('data.attachments.0'));
        $this->assertArrayNotHasKey('disk', $response->json('data.attachments.0'));

        $this->get("/api/v1/requests/{$request->id}/attachments/{$attachment->id}")
            ->assertOk()
            ->assertDownload('evidence.txt');

        Sanctum::actingAs(User::query()->where('email', 'maria.requestee@example.com')->firstOrFail());
        $this->getJson("/api/v1/requests/{$request->id}")->assertForbidden();
    }

    private function createRequest(User $requester, string $jobNumber, string $description): ServiceRequest
    {
        return ServiceRequest::query()->create([
            'job_order_number' => $jobNumber,
            'requester_id' => $requester->id,
            'requester_name' => $requester->name,
            'requester_email' => $requester->email,
            'request_type_id' => RequestType::query()->where('code', 'network')->firstOrFail()->id,
            'request_subtype_id' => null,
            'division_id' => null,
            'section_id' => null,
            'severity_id' => null,
            'selected_priority_id' => Priority::query()->where('code', 'low')->firstOrFail()->id,
            'effective_priority_id' => Priority::query()->where('code', 'low')->firstOrFail()->id,
            'current_status_id' => RequestStatus::query()->where('code', 'pending')->firstOrFail()->id,
            'description' => $description,
            'priority_review_status' => 'not_required',
            'submitted_at' => now()->subHours(2),
        ]);
    }
}
