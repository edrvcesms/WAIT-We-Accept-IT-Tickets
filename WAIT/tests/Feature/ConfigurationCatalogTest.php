<?php

namespace Tests\Feature;

use App\Models\PersonnelProfile;
use App\Models\RequestSubtype;
use App\Models\RequestType;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ConfigurationCatalogTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_can_manage_and_deactivate_catalog_entries(): void
    {
        $this->seed();
        Sanctum::actingAs(User::query()->where('email', 'superadmin@example.com')->firstOrFail());

        $division = $this->postJson('/api/v1/divisions', [
            'name' => 'Digital Services',
        ])->assertCreated()->assertJsonPath('data.code', 'digital-services')->json('data');
        $this->patchJson("/api/v1/divisions/{$division['id']}", [
            'name' => 'Digital Services Division',
        ])->assertOk()->assertJsonPath('data.name', 'Digital Services Division')
            ->assertJsonPath('data.code', 'digital-services-division');

        $section = $this->postJson('/api/v1/sections', [
            'name' => 'Systems Section',
            'division_ids' => [$division['id']],
        ])->assertCreated()
            ->assertJsonPath('data.code', 'systems-section')
            ->assertJsonPath('data.divisions.0.id', $division['id'])
            ->json('data');
        $this->patchJson("/api/v1/sections/{$section['id']}", [
            'name' => 'Systems Operations',
        ])->assertOk()
            ->assertJsonPath('data.name', 'Systems Operations')
            ->assertJsonPath('data.code', 'systems-operations');

        $requestType = $this->postJson('/api/v1/request-types', [
            'name' => 'Digital Service',
            'description' => 'Digital support requests.',
        ])->assertCreated()->assertJsonPath('data.code', 'digital-service')->json('data');
        $this->patchJson("/api/v1/request-types/{$requestType['id']}", [
            'description' => 'Digital service requests.',
        ])->assertOk()->assertJsonPath('data.description', 'Digital service requests.');

        $subRequest = $this->postJson('/api/v1/request-subtypes', [
            'request_type_id' => $requestType['id'],
            'name' => 'Access request',
        ])->assertCreated()->assertJsonPath('data.code', 'access-request')->json('data');
        $this->patchJson("/api/v1/request-subtypes/{$subRequest['id']}", [
            'name' => 'Account access request',
        ])->assertOk()
            ->assertJsonPath('data.name', 'Account access request')
            ->assertJsonPath('data.code', 'account-access-request');

        $this->deleteJson("/api/v1/divisions/{$division['id']}")->assertNoContent();
        $this->deleteJson("/api/v1/sections/{$section['id']}")->assertNoContent();
        $this->deleteJson("/api/v1/request-types/{$requestType['id']}")->assertNoContent();
        $this->deleteJson("/api/v1/request-subtypes/{$subRequest['id']}")->assertNoContent();

        $this->assertDatabaseHas('divisions', ['id' => $division['id'], 'is_active' => false]);
        $this->assertDatabaseHas('sections', ['id' => $section['id'], 'is_active' => false]);
        $this->assertDatabaseHas('request_types', ['id' => $requestType['id'], 'is_active' => false]);
        $this->assertDatabaseHas('request_subtypes', ['id' => $subRequest['id'], 'is_active' => false]);
        $this->assertDatabaseHas('section_division', [
            'section_id' => $section['id'],
            'division_id' => $division['id'],
        ]);

        $catalogs = $this->getJson('/api/v1/configuration/catalogs')->assertOk()->json('data');
        $managedDivision = collect($catalogs['divisions'])->firstWhere('id', $division['id']);
        $this->assertFalse($managedDivision['is_active']);
    }

    public function test_regular_admin_cannot_manage_catalogs(): void
    {
        $this->seed();
        Sanctum::actingAs(User::query()->where('email', 'admin@example.com')->firstOrFail());

        $this->getJson('/api/v1/configuration/catalogs')->assertForbidden();
        $this->postJson('/api/v1/divisions', [
            'name' => 'Unauthorized Division',
            'code' => 'NOAUTH',
        ])->assertForbidden();

        $this->assertDatabaseMissing('divisions', ['code' => 'NOAUTH']);

        $profile = PersonnelProfile::query()->whereHas('user', fn ($query) => $query->where('email', 'personnel@example.com'))->firstOrFail();
        $requestType = RequestType::query()->where('code', 'network')->firstOrFail();
        $this->postJson("/api/v1/personnel/{$profile->id}/expertise", [
            'request_type_id' => $requestType->id,
        ])->assertForbidden();
    }

    public function test_super_admin_can_add_and_remove_valid_personnel_expertise(): void
    {
        $this->seed();
        Sanctum::actingAs(User::query()->where('email', 'superadmin@example.com')->firstOrFail());
        $profile = PersonnelProfile::query()
            ->whereHas('user', fn ($query) => $query->where('email', 'personnel@example.com'))
            ->firstOrFail();
        $requestType = RequestType::query()->where('code', 'network')->firstOrFail();
        $subtype = RequestSubtype::query()
            ->where('request_type_id', $requestType->id)
            ->where('code', 'wifi')
            ->firstOrFail();

        $expertise = $this->postJson("/api/v1/personnel/{$profile->id}/expertise", [
            'request_type_id' => $requestType->id,
            'request_subtype_id' => $subtype->id,
        ])->assertCreated()
            ->assertJsonPath('data.request_type.id', $requestType->id)
            ->assertJsonPath('data.request_subtype.id', $subtype->id)
            ->json('data');

        $this->postJson("/api/v1/personnel/{$profile->id}/expertise", [
            'request_type_id' => $requestType->id,
            'request_subtype_id' => $subtype->id,
        ])->assertUnprocessable();

        $accountType = RequestType::query()->where('code', 'account')->firstOrFail();
        $this->postJson("/api/v1/personnel/{$profile->id}/expertise", [
            'request_type_id' => $accountType->id,
            'request_subtype_id' => $subtype->id,
        ])->assertUnprocessable()->assertJsonValidationErrors('request_subtype_id');

        $this->deleteJson("/api/v1/personnel/{$profile->id}/expertise/{$expertise['id']}")
            ->assertNoContent();
        $this->assertDatabaseMissing('personnel_expertise', ['id' => $expertise['id']]);
    }
}
