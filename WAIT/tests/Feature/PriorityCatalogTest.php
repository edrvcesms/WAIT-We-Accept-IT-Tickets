<?php

namespace Tests\Feature;

use App\Models\Priority;
use App\Models\RequestType;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PriorityCatalogTest extends TestCase
{
    use RefreshDatabase;

    public function test_catalog_lists_low_medium_and_high_priorities_in_order(): void
    {
        $this->seed();

        $response = $this->getJson('/api/v1/catalog')->assertOk();
        $priorities = collect($response->json('data.priorities'))->pluck('name')->all();

        $this->assertSame(['Low', 'Medium', 'High'], $priorities);
    }

    public function test_inactive_priorities_cannot_be_submitted(): void
    {
        $this->seed();
        $retiredPriority = Priority::query()->create([
            'name' => 'Common',
            'code' => 'common',
            'requires_manager_review' => false,
            'sort_order' => 0,
            'is_active' => false,
        ]);
        Sanctum::actingAs(User::query()->where('email', 'requestee@example.com')->firstOrFail());

        $this->postJson('/api/v1/requests', [
            'request_type_id' => RequestType::query()->where('code', 'network')->firstOrFail()->id,
            'priority_id' => $retiredPriority->id,
            'description' => 'Cannot submit a retired priority.',
        ])->assertUnprocessable()->assertJsonValidationErrors('priority_id');
    }
}
