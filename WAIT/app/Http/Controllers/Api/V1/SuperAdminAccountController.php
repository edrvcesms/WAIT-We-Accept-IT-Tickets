<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Division;
use App\Models\PersonnelProfile;
use App\Models\Section;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Spatie\Permission\Models\Role;

class SuperAdminAccountController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['sometimes', 'nullable', 'string', 'max:100'],
            'role' => ['sometimes', 'nullable', 'string', Rule::exists('roles', 'name')->where('guard_name', 'web')],
            'division_id' => ['sometimes', 'nullable', 'integer', Rule::exists('divisions', 'id')],
            'section_id' => ['sometimes', 'nullable', 'integer', Rule::exists('sections', 'id')],
            'status' => ['sometimes', 'nullable', Rule::in(['active', 'inactive'])],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);
        $search = trim((string) ($filters['search'] ?? ''));

        $users = User::query()
            ->with(['roles:id,name', 'division:id,name', 'section:id,name'])
            ->when($search !== '', fn ($query) => $query->where(function ($query) use ($search): void {
                $query->where('name', 'like', '%'.$search.'%')
                    ->orWhere('email', 'like', '%'.$search.'%');
            }))
            ->when(isset($filters['role']), fn ($query) => $query->whereHas(
                'roles',
                fn ($roleQuery) => $roleQuery->where('name', $filters['role']),
            ))
            ->when(isset($filters['division_id']), fn ($query) => $query->where('division_id', $filters['division_id']))
            ->when(isset($filters['section_id']), fn ($query) => $query->where('section_id', $filters['section_id']))
            ->when(isset($filters['status']), fn ($query) => $query->where('is_active', $filters['status'] === 'active'))
            ->latest('id')
            ->paginate($filters['per_page'] ?? 15);

        return response()->json([
            'data' => collect($users->items())->map(fn (User $user): array => [
                'id' => $user->id,
                'first_name' => $user->first_name,
                'middle_name' => $user->middle_name,
                'last_name' => $user->last_name,
                'name' => $user->name,
                'email' => $user->email,
                'division_id' => $user->division_id,
                'division' => $user->division?->name,
                'section_id' => $user->section_id,
                'section' => $user->section?->name,
                'role' => $user->roles->first()?->name,
                'is_active' => $user->is_active,
                'created_at' => $user->created_at,
            ]),
            'meta' => [
                'current_page' => $users->currentPage(),
                'last_page' => $users->lastPage(),
                'per_page' => $users->perPage(),
                'total' => $users->total(),
            ],
            'stats' => [
                'total' => User::query()->count(),
                'active' => User::query()->where('is_active', true)->count(),
                'inactive' => User::query()->where('is_active', false)->count(),
            ],
            'roles' => Role::query()->where('guard_name', 'web')->orderBy('name')->pluck('name'),
            'divisions' => Division::query()->where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'sections' => Section::query()
                ->where('is_active', true)
                ->with('divisions:id')
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn (Section $section): array => [
                    'id' => $section->id,
                    'name' => $section->name,
                    'division_ids' => $section->divisions->pluck('id'),
                ]),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validatedData($request);
        $temporaryPassword = Str::password(16);

        $user = DB::transaction(function () use ($data, $temporaryPassword, $request): User {
            $user = User::query()->create($this->userAttributes($data) + [
                'password' => Hash::make($temporaryPassword),
            ]);
            $user->syncRoles($data['role']);
            $this->syncPersonnelProfile($user, $data['role'], (int) $request->user()->id);

            return $user;
        });

        return response()->json([
            'data' => [
                'id' => $user->id,
                'temporary_password' => $temporaryPassword,
            ],
        ], 201);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        $data = $this->validatedData($request, $user);
        $isActive = $data['is_active'] ?? (bool) $user->is_active;
        abort_if(
            $user->is($request->user()) && ($data['role'] !== $user->getRoleNames()->first() || ! $isActive),
            422,
            'You cannot change your own role or deactivate your own account.',
        );

        DB::transaction(function () use ($data, $user, $request): void {
            $user->update($this->userAttributes($data, $user));
            $user->syncRoles($data['role']);
            $this->syncPersonnelProfile($user, $data['role'], (int) $request->user()->id);

            if (! $user->is_active) {
                $this->revokeSessions($user);
            }
        });

        return response()->json(['data' => $user->fresh()->load('roles:id,name')]);
    }

    public function updateStatus(Request $request, User $user): JsonResponse
    {
        $data = $request->validate(['is_active' => ['required', 'boolean']]);
        abort_if($user->is($request->user()), 422, 'You cannot change your own account status.');
        $this->ensureNoActiveAssignment($user);

        DB::transaction(function () use ($data, $user, $request): void {
            $user->update(['is_active' => $data['is_active']]);
            $profile = $user->personnelProfile;
            if ($profile) {
                $profile->update(['is_active' => $data['is_active']]);
                $profile->availability()->update([
                    'status' => 'unavailable',
                    'changed_by' => $request->user()->id,
                    'changed_at' => now(),
                ]);
            }

            if (! $data['is_active']) {
                $this->revokeSessions($user);
            }
        });

        return response()->json(['data' => ['is_active' => (bool) $user->is_active]]);
    }

    public function resetPassword(Request $request, User $user): JsonResponse
    {
        abort_if($user->is($request->user()), 422, 'You cannot reset your own password here.');

        $temporaryPassword = Str::password(16);
        DB::transaction(function () use ($user, $temporaryPassword): void {
            $user->update(['password' => Hash::make($temporaryPassword)]);
            $this->revokeSessions($user);
        });

        return response()->json(['data' => ['temporary_password' => $temporaryPassword]]);
    }

    /**
     * @return array<string, mixed>
     */
    private function validatedData(Request $request, ?User $user = null): array
    {
        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:80'],
            'middle_name' => ['nullable', 'string', 'max:80'],
            'last_name' => ['required', 'string', 'max:80'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user?->id)],
            'division_id' => ['required', 'integer', Rule::exists('divisions', 'id')->where('is_active', true)],
            'section_id' => ['required', 'integer', Rule::exists('sections', 'id')->where('is_active', true)],
            'role' => ['required', 'string', Rule::exists('roles', 'name')->where('guard_name', 'web')],
            'is_active' => ['sometimes', 'required', 'boolean'],
        ]);

        $sectionBelongsToDivision = Division::query()
            ->whereKey($data['division_id'])
            ->whereHas('sections', fn ($query) => $query->whereKey($data['section_id']))
            ->exists();
        if (! $sectionBelongsToDivision) {
            throw ValidationException::withMessages([
                'section_id' => 'Choose a section associated with the selected division.',
            ]);
        }

        return $data;
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function userAttributes(array $data, ?User $user = null): array
    {
        return [
            'first_name' => $data['first_name'],
            'middle_name' => $data['middle_name'] ?? null,
            'last_name' => $data['last_name'],
            'name' => implode(' ', array_filter([$data['first_name'], $data['middle_name'] ?? null, $data['last_name']])),
            'email' => Str::lower($data['email']),
            'division_id' => $data['division_id'],
            'section_id' => $data['section_id'],
            'is_active' => $data['is_active'] ?? $user?->is_active ?? true,
        ];
    }

    private function syncPersonnelProfile(User $user, string $roleName, int $actorId): void
    {
        $profile = $user->personnelProfile;

        if ($roleName !== 'Personnel') {
            $this->ensureNoActiveAssignment($user);
            $profile?->update(['is_active' => false]);
            $profile?->availability()->update([
                'status' => 'unavailable',
                'changed_by' => $actorId,
                'changed_at' => now(),
            ]);

            return;
        }

        $profile = $profile ?? new PersonnelProfile(['user_id' => $user->id]);
        $profile->fill(['is_active' => (bool) $user->is_active]);
        $profile->save();
        $availability = $profile->availability()->firstOrCreate(
            ['personnel_profile_id' => $profile->id],
            ['status' => 'unavailable', 'changed_by' => $actorId, 'changed_at' => now()],
        );
        if (! $user->is_active) {
            $availability->update([
                'status' => 'unavailable',
                'changed_by' => $actorId,
                'changed_at' => now(),
            ]);
        }
    }

    private function ensureNoActiveAssignment(User $user): void
    {
        abort_if(
            $user->personnelProfile?->current_request_id !== null,
            409,
            'This personnel account has an active request. Reassign or complete it before deactivating or changing its role.',
        );
    }

    private function revokeSessions(User $user): void
    {
        $user->tokens()->delete();

        if (config('session.driver') === 'database') {
            DB::table('sessions')->where('user_id', $user->id)->delete();
        }
    }
}
