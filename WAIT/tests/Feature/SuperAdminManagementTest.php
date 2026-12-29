<?php

namespace Tests\Feature;

use App\Models\Division;
use App\Models\PersonnelProfile;
use App\Models\Priority;
use App\Models\RequestStatus;
use App\Models\RequestSubtype;
use App\Models\RequestType;
use App\Models\Section;
use App\Models\ServiceRequest;
use App\Models\Severity;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SuperAdminManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_can_create_personnel_account_and_personnel_profile(): void
    {
        $this->seed();
        Sanctum::actingAs(User::query()->where('email', 'superadmin@example.com')->firstOrFail());
        $division = Division::query()->where('code', 'RND')->firstOrFail();
        $section = Section::query()->where('code', 'IT')->firstOrFail();

        $response = $this->postJson('/api/v1/admin/users', [
            'first_name' => 'Alex',
            'middle_name' => 'M',
            'last_name' => 'Rivera',
            'email' => 'alex.rivera@example.com',
            'division_id' => $division->id,
            'section_id' => $section->id,
            'role' => 'Personnel',
        ])->assertCreated();

        $user = User::query()->where('email', 'alex.rivera@example.com')->firstOrFail();
        $this->assertSame('Alex M Rivera', $user->name);
        $this->assertTrue(Hash::check($response->json('data.temporary_password'), $user->password));
        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'division_id' => $division->id,
            'section_id' => $section->id,
        ]);
        $this->assertDatabaseHas('personnel_profiles', ['user_id' => $user->id]);
        $this->assertDatabaseHas('personnel_availability', [
            'personnel_profile_id' => PersonnelProfile::query()->where('user_id', $user->id)->value('id'),
            'status' => 'unavailable',
        ]);
    }

    public function test_account_creation_rejects_a_section_outside_the_selected_division(): void
    {
        $this->seed();
        Sanctum::actingAs(User::query()->where('email', 'superadmin@example.com')->firstOrFail());
        $division = Division::query()->where('code', 'RND')->firstOrFail();
        $section = Section::query()->where('code', 'HR')->firstOrFail();

        $this->postJson('/api/v1/admin/users', [
            'first_name' => 'Taylor',
            'last_name' => 'Lee',
            'email' => 'taylor.lee@example.com',
            'division_id' => $division->id,
            'section_id' => $section->id,
            'role' => 'Requestee',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('section_id');

        $this->assertDatabaseMissing('users', ['email' => 'taylor.lee@example.com']);
    }

    public function test_only_super_admin_can_manage_accounts_and_inactive_accounts_cannot_login(): void
    {
        $this->seed();

        Sanctum::actingAs(User::query()->where('email', 'requestee@example.com')->firstOrFail());
        $this->getJson('/api/v1/admin/users')->assertForbidden();

        $inactiveUser = User::factory()->create([
            'email' => 'inactive@example.com',
            'password' => Hash::make('password'),
            'is_active' => false,
        ]);
        $inactiveUser->assignRole('Requestee');

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/v1/auth/login', [
            'email' => 'inactive@example.com',
            'password' => 'password',
        ])->assertForbidden()->assertJsonPath('code', 'account_inactive');
    }

    public function test_deactivating_an_account_revokes_its_existing_api_tokens(): void
    {
        $this->seed();
        $user = User::factory()->create(['is_active' => true]);
        $user->assignRole('Requestee');
        $token = $user->createToken('existing-session')->accessToken;
        Sanctum::actingAs(User::query()->where('email', 'superadmin@example.com')->firstOrFail());

        $this->patchJson("/api/v1/admin/users/{$user->id}/status", ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $token->id]);
    }

    public function test_super_admin_can_manage_role_access_and_attachment_limits(): void
    {
        $this->seed();
        Sanctum::actingAs(User::query()->where('email', 'superadmin@example.com')->firstOrFail());

        $access = $this->getJson('/api/v1/admin/access')->assertOk();
        $permissionId = collect($access->json('data.permissions'))->firstWhere('name', 'requests.submit')['id'];
        $role = $this->postJson('/api/v1/admin/roles', [
            'name' => 'Auditor',
            'description' => 'Read-only auditing role.',
            'permission_ids' => [$permissionId],
        ])->assertCreated();

        $this->assertSame('Auditor', $role->json('data.name'));
        $this->assertSame([$permissionId], collect($role->json('data.permissions'))->pluck('id')->all());

        $roleId = $role->json('data.id');
        $updatedPermissionId = collect($access->json('data.permissions'))->firstWhere('name', 'requests.view-all')['id'];
        $this->putJson("/api/v1/admin/roles/{$roleId}", [
            'name' => 'Auditor',
            'description' => 'Updated role description.',
            'permission_ids' => [$updatedPermissionId],
        ])->assertOk()
            ->assertJsonPath('data.description', 'Updated role description.')
            ->assertJsonPath('data.permissions.0.id', $updatedPermissionId);

        $this->assertDatabaseHas('role_has_permissions', [
            'role_id' => $roleId,
            'permission_id' => $updatedPermissionId,
        ]);
        $this->assertDatabaseMissing('role_has_permissions', [
            'role_id' => $roleId,
            'permission_id' => $permissionId,
        ]);

        $this->postJson('/api/v1/admin/permissions', ['name' => 'new-permission'])
            ->assertCreated()
            ->assertJsonPath('data.name', 'new-permission');
        $this->postJson('/api/v1/admin/permissions', ['name' => 'New Permission'])
            ->assertUnprocessable();

        $this->putJson('/api/v1/admin/settings/attachments', [
            'max_file_size_mb' => 20,
            'max_files_per_request' => 3,
            'allowed_file_types' => ['pdf', 'png'],
        ])->assertOk();

        $this->assertSame(20, SystemSetting::attachmentOptions()['max_file_size_mb']);
        $this->assertSame(3, SystemSetting::attachmentOptions()['max_files_per_request']);
        $this->assertSame(['pdf', 'png'], SystemSetting::attachmentOptions()['allowed_file_types']);
        $this->getJson('/api/v1/catalog')->assertJsonPath('data.attachment_settings.max_file_size_mb', 20);
    }

    public function test_super_admin_configuration_is_exposed_to_the_public_catalog(): void
    {
        $this->seed();
        Sanctum::actingAs(User::query()->where('email', 'superadmin@example.com')->firstOrFail());

        $requestType = RequestType::query()->firstOrFail();
        $priority = Priority::query()->where('code', 'high')->firstOrFail();
        $pending = RequestStatus::query()->where('code', 'pending')->firstOrFail();
        $this->putJson('/api/v1/admin/configuration/general', [
            'app_name' => 'WAIT Service Desk',
            'app_description' => 'IT support for staff.',
            'default_category_id' => $requestType->id,
            'default_priority_id' => $priority->id,
            'default_status_id' => $pending->id,
            'max_attachment_mb' => 12,
            'max_files_per_request' => 4,
            'allowed_file_types' => 'pdf,png',
            'response_hours' => 36,
            'closed_from' => '18:00',
            'closed_to' => '07:00',
        ])->assertOk()->assertJsonPath('data.app_name', 'WAIT Service Desk');

        $this->putJson('/api/v1/admin/configuration/notifications', [
            'email_enabled' => false,
            'email_created' => false,
            'email_assigned' => false,
            'email_status' => false,
            'email_escalated' => false,
            'email_resolved' => false,
            'app_enabled' => true,
            'app_assigned' => false,
            'app_status' => true,
            'app_escalated' => true,
        ])->assertOk()->assertJsonPath('data.app_assigned', false);

        $severityId = Severity::query()->where('code', $priority->code)->value('id');
        $this->getJson('/api/v1/catalog')
            ->assertOk()
            ->assertJsonPath('data.application_settings.app_name', 'WAIT Service Desk')
            ->assertJsonPath('data.application_settings.default_request_type_id', $requestType->id)
            ->assertJsonPath('data.application_settings.default_severity_id', $severityId)
            ->assertJsonPath('data.attachment_settings.max_file_size_mb', 12);
    }

    public function test_priority_configuration_keeps_severity_mapping_and_workflow_statuses_fixed(): void
    {
        $this->seed();
        Sanctum::actingAs(User::query()->where('email', 'superadmin@example.com')->firstOrFail());

        $priority = $this->postJson('/api/v1/admin/configuration-records/priorities', [
            'name' => 'Urgent',
            'description' => 'Needs prompt review.',
            'score' => 0.75,
            'color' => '#7c3aed',
            'requires_manager_review' => true,
        ])->assertCreated()->json('data');

        $this->assertDatabaseHas('severities', [
            'code' => 'urgent',
            'name' => 'Urgent',
            'sort_order' => 75,
        ]);
        $this->assertDatabaseHas('priorities', [
            'id' => $priority['id'],
            'color' => '#7c3aed',
            'sort_order' => 75,
        ]);

        $inProgress = RequestStatus::query()->where('code', 'in_progress')->firstOrFail();
        $this->putJson("/api/v1/admin/configuration-records/statuses/{$inProgress->id}", [
            'name' => 'Being handled',
            'color' => '#0f766e',
        ])->assertOk()
            ->assertJsonPath('data.color', '#0f766e')
            ->assertJsonPath('data.name', 'In Progress');

        $this->postJson('/api/v1/admin/configuration-records/statuses', [
            'name' => 'Waiting',
        ])->assertStatus(422);
        $this->assertDatabaseCount('request_statuses', 3);
    }

    public function test_status_settings_only_expose_the_three_workflow_states(): void
    {
        $this->seed();
        Sanctum::actingAs(User::query()->where('email', 'superadmin@example.com')->firstOrFail());
        RequestStatus::query()->create([
            'code' => 'legacy_waiting',
            'name' => 'Legacy waiting',
            'color' => '#64748b',
            'is_terminal' => false,
        ]);

        $statuses = $this->getJson('/api/v1/admin/configuration-records/statuses')
            ->assertOk()
            ->json('data');

        $this->assertSame(
            ['accomplished', 'in_progress', 'pending'],
            collect($statuses)->pluck('code')->sort()->values()->all(),
        );
    }

    public function test_default_request_type_cannot_be_deactivated_through_catalog_management(): void
    {
        $this->seed();
        Sanctum::actingAs(User::query()->where('email', 'superadmin@example.com')->firstOrFail());
        $requestType = RequestType::query()->firstOrFail();
        SystemSetting::query()->updateOrCreate(
            ['key' => 'general'],
            ['value' => array_replace(SystemSetting::generalOptions(), ['default_category_id' => $requestType->id])],
        );

        $this->deleteJson("/api/v1/request-types/{$requestType->id}")
            ->assertStatus(422);
        $this->assertTrue($requestType->fresh()->is_active);
    }

    public function test_backup_management_is_super_admin_only_and_reports_unsupported_drivers(): void
    {
        $this->seed();
        $superAdmin = User::query()->where('email', 'superadmin@example.com')->firstOrFail();
        Sanctum::actingAs($superAdmin);

        $this->getJson('/api/v1/admin/backups')
            ->assertOk()
            ->assertJsonPath('driver', config('database.default'));

        if (DB::connection()->getDriverName() !== 'mysql') {
            $this->postJson('/api/v1/admin/backups')
                ->assertStatus(503)
                ->assertJsonPath('message', 'Automated backups are currently supported only for MySQL databases.');
        }

        Sanctum::actingAs(User::query()->where('email', 'requestee@example.com')->firstOrFail());
        $this->getJson('/api/v1/admin/backups')->assertForbidden();
    }

    public function test_deactivating_personnel_rejects_accounts_with_an_active_assignment(): void
    {
        $this->seed();
        $personnel = User::query()->where('email', 'personnel@example.com')->firstOrFail();
        $profile = PersonnelProfile::query()->where('user_id', $personnel->id)->firstOrFail();
        $requester = User::query()->where('email', 'requestee@example.com')->firstOrFail();
        $requestType = RequestType::query()->firstOrFail();
        $priority = Priority::query()->firstOrFail();
        $serviceRequest = ServiceRequest::query()->create([
            'job_order_number' => 'JON-SUPERADMIN-TEST',
            'requester_id' => $requester->id,
            'requester_name' => $requester->name,
            'requester_email' => $requester->email,
            'request_type_id' => $requestType->id,
            'request_subtype_id' => RequestSubtype::query()->where('request_type_id', $requestType->id)->value('id'),
            'division_id' => Division::query()->firstOrFail()->id,
            'section_id' => Section::query()->firstOrFail()->id,
            'severity_id' => null,
            'selected_priority_id' => $priority->id,
            'effective_priority_id' => $priority->id,
            'current_status_id' => RequestStatus::query()->where('code', 'pending')->firstOrFail()->id,
            'description' => 'Active assignment guard test.',
            'priority_review_status' => 'not_required',
            'submitted_at' => now(),
        ]);
        $profile->update(['current_request_id' => $serviceRequest->id]);
        Sanctum::actingAs(User::query()->where('email', 'superadmin@example.com')->firstOrFail());

        $this->patchJson("/api/v1/admin/users/{$personnel->id}/status", ['is_active' => false])
            ->assertStatus(409);

        $this->assertTrue($personnel->fresh()->is_active);
    }
}
