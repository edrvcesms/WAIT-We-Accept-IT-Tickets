<?php

namespace Tests\Feature;

use App\Models\Division;
use App\Models\Priority;
use App\Models\RequestType;
use App\Models\Section;
use App\Models\Severity;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RequestSubmissionTest extends TestCase
{
    use RefreshDatabase;

    public function test_request_can_be_submitted_without_a_title_and_sequence_starts_at_one(): void
    {
        $this->seed();

        Sanctum::actingAs(User::query()->where('email', 'requestee@example.com')->firstOrFail());
        $jobNumberDate = now()->format('d-Y');

        $response = $this->postJson('/api/v1/requests', [
            'division_id' => Division::query()->where('code', 'RND')->firstOrFail()->id,
            'section_id' => Section::query()->where('code', 'IT')->firstOrFail()->id,
            'request_type_id' => RequestType::query()->where('code', 'hardware')->firstOrFail()->id,
            'priority_id' => Priority::query()->where('code', 'low')->firstOrFail()->id,
            'description' => 'Unable to access the network.',
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.job_order_number', 'JON-'.$jobNumberDate.'-01');

        $this->assertFalse(Schema::hasColumn('requests', 'title'));
        $this->assertDatabaseCount('requests', 1);
    }

    public function test_requestee_can_submit_severity_and_supporting_attachment(): void
    {
        Storage::fake('local');
        $this->seed();
        $requestee = User::query()->where('email', 'requestee@example.com')->firstOrFail();
        Sanctum::actingAs($requestee);
        $attachment = UploadedFile::fake()->create('network-notes.txt', 10, 'text/plain');

        $response = $this->post('/api/v1/requests', [
            'division_id' => Division::query()->where('code', 'RND')->firstOrFail()->id,
            'section_id' => Section::query()->where('code', 'IT')->firstOrFail()->id,
            'request_type_id' => RequestType::query()->where('code', 'network')->firstOrFail()->id,
            'request_subtype_id' => null,
            'severity_id' => Severity::query()->where('code', 'medium')->firstOrFail()->id,
            'description' => 'The network connection is unstable.',
            'attachments' => [$attachment],
        ])->assertCreated();

        $requestId = $response->json('data.id');
        $storedPath = "request-attachments/{$requestId}/{$attachment->hashName()}";

        $response->assertJsonPath('data.severity.code', 'medium');
        $this->assertArrayNotHasKey('storage_path', $response->json('data.attachments.0'));
        $this->assertArrayNotHasKey('disk', $response->json('data.attachments.0'));
        $this->assertDatabaseHas('request_attachments', [
            'request_id' => $requestId,
            'original_name' => 'network-notes.txt',
            'category' => 'supporting',
        ]);
        Storage::disk('local')->assertExists($storedPath);
    }

    public function test_requestee_must_select_both_division_and_section(): void
    {
        $this->seed();
        Sanctum::actingAs(User::query()->where('email', 'requestee@example.com')->firstOrFail());

        $this->postJson('/api/v1/requests', [
            'request_type_id' => RequestType::query()->where('code', 'hardware')->firstOrFail()->id,
            'severity_id' => Severity::query()->where('code', 'low')->firstOrFail()->id,
            'description' => 'A required organization field is missing.',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['division_id', 'section_id']);
    }
}
