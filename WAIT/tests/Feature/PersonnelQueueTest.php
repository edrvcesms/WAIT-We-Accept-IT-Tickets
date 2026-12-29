<?php

namespace Tests\Feature;

use App\Models\Division;
use App\Models\Priority;
use App\Models\RequestQueue;
use App\Models\RequestStatus;
use App\Models\RequestSubtype;
use App\Models\RequestType;
use App\Models\Section;
use App\Models\ServiceRequest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PersonnelQueueTest extends TestCase
{
    use RefreshDatabase;

    public function test_assigned_personnel_can_complete_request_with_resolution_attachment(): void
    {
        Storage::fake('local');
        $this->seed();

        $requester = User::query()->where('email', 'requestee@example.com')->firstOrFail();
        Sanctum::actingAs($requester);

        $submission = $this->postJson('/api/v1/requests', [
            'division_id' => Division::query()->where('code', 'RND')->firstOrFail()->id,
            'section_id' => Section::query()->where('code', 'IT')->firstOrFail()->id,
            'request_type_id' => RequestType::query()->where('code', 'network')->firstOrFail()->id,
            'request_subtype_id' => RequestSubtype::query()->where('code', 'wifi')->firstOrFail()->id,
            'priority_id' => Priority::query()->where('code', 'low')->firstOrFail()->id,
            'description' => 'The network connection is unstable.',
        ])->assertCreated();

        $requestId = $submission->json('data.id');
        $personnel = User::query()->where('email', 'network.personnel@example.com')->firstOrFail();
        Sanctum::actingAs($personnel);
        $this->postJson("/api/v1/requests/{$requestId}/start-queued")->assertOk();

        $attachment = UploadedFile::fake()->create('resolution.txt', 10, 'text/plain');
        $response = $this->post("/api/v1/requests/{$requestId}/complete", [
            'resolution_details' => 'Restored network connectivity.',
            'recommendation' => 'Monitor the access point.',
            'attachments' => [$attachment],
        ])->assertOk()
            ->assertJsonPath('data.status.code', 'accomplished')
            ->assertJsonPath('data.resolution.resolution_details', 'Restored network connectivity.')
            ->assertJsonPath('data.attachments.0.original_name', 'resolution.txt');

        $this->assertDatabaseHas('request_resolutions', [
            'request_id' => $requestId,
            'resolution_details' => 'Restored network connectivity.',
        ]);
        $this->assertArrayNotHasKey('storage_path', $response->json('data.attachments.0'));
        Storage::disk('local')->assertExists("request-attachments/{$requestId}/{$attachment->hashName()}");
    }

    public function test_queue_is_limited_to_personnel_with_matching_expertise_and_includes_request_type(): void
    {
        $this->seed();

        Sanctum::actingAs(User::query()->where('email', 'requestee@example.com')->firstOrFail());

        $submission = $this->postJson('/api/v1/requests', [
            'division_id' => Division::query()->where('code', 'RND')->firstOrFail()->id,
            'section_id' => Section::query()->where('code', 'IT')->firstOrFail()->id,
            'request_type_id' => RequestType::query()->where('code', 'network')->firstOrFail()->id,
            'request_subtype_id' => RequestSubtype::query()->where('code', 'wifi')->firstOrFail()->id,
            'priority_id' => Priority::query()->where('code', 'high')->firstOrFail()->id,
            'description' => 'Wi-Fi access is unavailable.',
        ])->assertCreated();

        $requestId = $submission->json('data.id');

        Sanctum::actingAs(User::query()->where('email', 'personnel@example.com')->firstOrFail());
        $this->getJson('/api/v1/personnel/me/queue')->assertExactJson(['data' => []]);

        Sanctum::actingAs(User::query()->where('email', 'hardware.personnel@example.com')->firstOrFail());

        $this->getJson('/api/v1/personnel/me/queue')->assertExactJson(['data' => []]);
        $this->postJson("/api/v1/requests/{$requestId}/start-queued")->assertForbidden();

        Sanctum::actingAs(User::query()->where('email', 'network.personnel@example.com')->firstOrFail());

        $this->getJson('/api/v1/personnel/me/queue')
            ->assertOk()
            ->assertJsonPath('data.0.request.request_type.name', 'Network and Connectivity');
        $this->postJson("/api/v1/requests/{$requestId}/start-queued")->assertOk();
    }

    public function test_matching_queue_is_ordered_by_review_priority_then_entry_time(): void
    {
        $this->seed();
        $requester = User::query()->where('email', 'requestee@example.com')->firstOrFail();
        $network = RequestType::query()->where('code', 'network')->firstOrFail();
        $wifi = RequestSubtype::query()->where('request_type_id', $network->id)->where('code', 'wifi')->firstOrFail();
        $lowPriority = Priority::query()->where('code', 'low')->firstOrFail();
        $highPriority = Priority::query()->where('code', 'high')->firstOrFail();
        $pending = RequestStatus::query()->where('code', 'pending')->firstOrFail();

        foreach ([
            ['JON-QUEUE-LOW', $lowPriority, now()->subMinutes(10)],
            ['JON-QUEUE-HIGH', $highPriority, now()],
        ] as [$jobNumber, $priority, $enteredAt]) {
            $serviceRequest = ServiceRequest::query()->create([
                'job_order_number' => $jobNumber,
                'requester_id' => $requester->id,
                'requester_name' => $requester->name,
                'requester_email' => $requester->email,
                'request_type_id' => $network->id,
                'request_subtype_id' => $wifi->id,
                'severity_id' => null,
                'selected_priority_id' => $priority->id,
                'effective_priority_id' => $priority->id,
                'current_status_id' => $pending->id,
                'description' => 'Queue ordering test.',
                'priority_review_status' => 'not_required',
                'submitted_at' => $enteredAt,
            ]);

            RequestQueue::query()->create([
                'request_id' => $serviceRequest->id,
                'status' => 'waiting',
                'entered_at' => $enteredAt,
            ]);
        }

        Sanctum::actingAs(User::query()->where('email', 'network.personnel@example.com')->firstOrFail());

        $response = $this->getJson('/api/v1/personnel/me/queue')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.request.job_order_number', 'JON-QUEUE-HIGH')
            ->assertJsonPath('data.1.request.job_order_number', 'JON-QUEUE-LOW');

        $highPriorityRequestId = $response->json('data.0.request.id');
        $this->postJson("/api/v1/requests/{$highPriorityRequestId}/start-queued")->assertOk();
    }
}
