<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class SuperAdminAccessController extends Controller
{
    private const SYSTEM_ROLES = ['Requestee', 'Personnel', 'Admin', 'Manager', 'Super Admin'];

    private const SYSTEM_PERMISSIONS = [
        'requests.submit',
        'requests.view-own',
        'requests.view-all',
        'requests.assign',
        'requests.update-assigned',
        'requests.complete',
        'requests.manage',
        'requests.priority-review',
        'users.manage',
        'roles.manage',
        'permissions.manage',
        'reports.view',
        'dashboards.view',
        'configuration.manage',
        'audit-logs.view',
    ];

    public function index(): JsonResponse
    {
        $roleUsers = DB::table('model_has_roles')
            ->select('role_id', DB::raw('COUNT(*) as users_count'))
            ->where('model_type', config('permission.models.user'))
            ->groupBy('role_id');

        $roles = Role::query()
            ->where('guard_name', 'web')
            ->with('permissions:id,name')
            ->leftJoinSub($roleUsers, 'role_user_counts', 'roles.id', '=', 'role_user_counts.role_id')
            ->select('roles.*')
            ->selectRaw('COALESCE(role_user_counts.users_count, 0) as users_count')
            ->orderBy('roles.name')
            ->get()
            ->map(fn (Role $role): array => [
                'id' => $role->id,
                'name' => $role->name,
                'description' => $role->description,
                'is_system' => in_array($role->name, self::SYSTEM_ROLES, true),
                'users_count' => (int) $role->users_count,
                'permissions' => $role->permissions,
            ]);

        return response()->json([
            'data' => [
                'roles' => $roles,
                'permissions' => Permission::query()
                    ->where('guard_name', 'web')
                    ->orderBy('name')
                    ->get(['id', 'name']),
            ],
        ]);
    }

    public function storeRole(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100', Rule::unique('roles', 'name')->where('guard_name', 'web')],
            'description' => ['nullable', 'string', 'max:255'],
            'permission_ids' => ['sometimes', 'array'],
            'permission_ids.*' => ['integer', Rule::exists('permissions', 'id')->where('guard_name', 'web')],
        ]);

        $role = DB::transaction(function () use ($data): Role {
            $role = Role::query()->create([
                'name' => $data['name'],
                'guard_name' => 'web',
            ]);
            $role->description = $data['description'] ?? null;
            $role->save();
            $role->syncPermissions($data['permission_ids'] ?? []);

            return $role->load('permissions:id,name');
        });

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return response()->json(['data' => $role], 201);
    }

    public function updateRole(Request $request, Role $role): JsonResponse
    {
        abort_unless($role->guard_name === 'web', 404);
        $isSystemRole = in_array($role->name, self::SYSTEM_ROLES, true);
        $data = $request->validate([
            'name' => [
                Rule::requiredIf(! $isSystemRole),
                'nullable',
                'string',
                'max:100',
                Rule::unique('roles', 'name')->where('guard_name', 'web')->ignore($role->id),
            ],
            'description' => ['nullable', 'string', 'max:255'],
            'permission_ids' => ['sometimes', 'array'],
            'permission_ids.*' => ['integer', Rule::exists('permissions', 'id')->where('guard_name', 'web')],
        ]);

        DB::transaction(function () use ($data, $role, $isSystemRole): void {
            $role->name = $isSystemRole ? $role->name : $data['name'];
            $role->description = $data['description'] ?? null;
            $role->save();
            if (array_key_exists('permission_ids', $data)) {
                $role->syncPermissions($data['permission_ids']);
            }
        });

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return response()->json(['data' => $role->fresh()->load('permissions:id,name')]);
    }

    public function destroyRole(Role $role): JsonResponse
    {
        abort_unless($role->guard_name === 'web', 404);
        abort_if(in_array($role->name, self::SYSTEM_ROLES, true), 422, 'System roles cannot be deleted.');
        abort_if($role->users()->exists(), 409, 'Remove this role from all accounts before deleting it.');

        $role->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return response()->json(['message' => 'Role deleted.']);
    }

    public function storePermission(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:125', 'regex:/^[a-z0-9._-]+$/', Rule::unique('permissions', 'name')->where('guard_name', 'web')],
        ]);
        $permission = Permission::query()->create([
            'name' => $data['name'],
            'guard_name' => 'web',
        ]);

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return response()->json(['data' => $permission], 201);
    }

    public function updatePermission(Request $request, Permission $permission): JsonResponse
    {
        abort_unless($permission->guard_name === 'web', 404);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:125', 'regex:/^[a-z0-9._-]+$/', Rule::unique('permissions', 'name')->where('guard_name', 'web')->ignore($permission->id)],
        ]);
        abort_if(
            in_array($permission->name, self::SYSTEM_PERMISSIONS, true) && $data['name'] !== $permission->name,
            422,
            'Built-in permission keys cannot be renamed.',
        );
        $permission->name = $data['name'];
        $permission->save();

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return response()->json(['data' => $permission->fresh()]);
    }

    public function destroyPermission(Permission $permission): JsonResponse
    {
        abort_unless($permission->guard_name === 'web', 404);
        abort_if(in_array($permission->name, self::SYSTEM_PERMISSIONS, true), 422, 'Built-in permissions cannot be deleted.');
        abort_if($permission->roles()->exists(), 409, 'Remove this permission from assigned roles before deleting it.');

        $permission->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return response()->json(['message' => 'Permission deleted.']);
    }
}
