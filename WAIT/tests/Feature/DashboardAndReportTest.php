<?php

namespace Tests\Feature;

use App\Models\Priority;
use App\Models\RequestStatus;
use App\Models\ServiceRequest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DashboardAndReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_summary_returns_request_counts_and_workload_uses_eager_loaded_availability(): void
    {
        $this->seed();
        $requester = User::query()->where('email', 'requestee@example.com')->firstOrFail();
        $this->createRequest($requester, 'JON-DASH-PENDING', 'pending');
        $this->createRequest($requester, 'JON-DASH-IN-PROGRESS', 'in_progress');
        $this->createRequest($requester, 'JON-DASH-ACCOMPLISHED', 'accomplished');
        Sanctum::actingAs(User::query()->where('email', 'admin@example.com')->firstOrFail());

        $this->getJson('/api/v1/dashboard/summary')
            ->assertOk()
            ->assertJsonPath('data.requests.pending', 1)
            ->assertJsonPath('data.requests.in_progress', 1)
            ->assertJsonPath('data.requests.accomplished', 1)
            ->assertJsonPath('data.requests.total', 3);

        DB::enableQueryLog();
        DB::flushQueryLog();

        $response = $this->getJson('/api/v1/dashboard/workload')
            ->assertOk();

        $availabilityQueries = collect(DB::getQueryLog())
            ->filter(fn (array $query): bool => str_contains($query['query'], 'personnel_availability'))
            ->count();

        $this->assertSame(1, $availabilityQueries);
        $this->assertTrue(collect($response->json('data'))->contains(
            fn (array $profile): bool => $profile['is_available'] === true,
        ));
    }

    public function test_performance_report_streams_completed_requests_and_preserves_average(): void
    {
        $this->seed();
        $requester = User::query()->where('email', 'requestee@example.com')->firstOrFail();
        $this->createCompletedRequest($requester, 'JON-REPORT-ONE-HOUR', 1);
        $this->createCompletedRequest($requester, 'JON-REPORT-THREE-HOURS', 3);
        Sanctum::actingAs(User::query()->where('email', 'admin@example.com')->firstOrFail());

        $this->getJson('/api/v1/reports/performance')
            ->assertOk()
            ->assertJsonPath('data.accomplished_count', 2)
            ->assertJsonPath('data.average_resolution_hours', 2);
    }

    private function createRequest(User $requester, string $jobNumber, string $status): ServiceRequest
    {
        $submittedAt = now()->subHours(4);
        $accomplishedAt = $status === 'accomplished' ? now() : null;

        return ServiceRequest::query()->create([
            'job_order_number' => $jobNumber,
            'requester_id' => $requester->id,
            'requester_name' => $requester->name,
            'requester_email' => $requester->email,
            'request_type_id' => DB::table('request_types')->value('id'),
            'severity_id' => null,
            'selected_priority_id' => Priority::query()->where('code', 'low')->firstOrFail()->id,
            'effective_priority_id' => Priority::query()->where('code', 'low')->firstOrFail()->id,
            'current_status_id' => RequestStatus::query()->where('code', $status)->firstOrFail()->id,
            'description' => 'Dashboard and report query test.',
            'priority_review_status' => 'not_required',
            'submitted_at' => $submittedAt,
            'accomplished_at' => $accomplishedAt,
        ]);
    }

    private function createCompletedRequest(User $requester, string $jobNumber, int $durationHours): ServiceRequest
    {
        $request = $this->createRequest($requester, $jobNumber, 'accomplished');
        $request->update([
            'submitted_at' => now()->subHours($durationHours),
            'accomplished_at' => now(),
        ]);

        return $request;
    }
}
