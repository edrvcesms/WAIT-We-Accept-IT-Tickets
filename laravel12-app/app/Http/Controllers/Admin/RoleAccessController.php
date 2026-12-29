<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class RoleAccessController extends Controller
{
    private const SYSTEM = ['user', 'staff', 'admin', 'manager', 'superadmin'];
    private const MODULES = ['User Management', 'Ticket Management', 'Department Management', 'Reports', 'System Administration'];

    public function roles(Request $request)
    {
        $data = $request->validate(['search' => ['nullable', 'string', 'max:100'], 'page' => ['nullable', 'integer', 'min:1']]);
        $query = $this->roleQuery()
            // Only the paginated table shows permissions; the sidebar list does not need them
            ->when(isset($data['page']), fn ($q) => $q->with('permissions:id,name'))
            ->when($data['search'] ?? null, fn ($q, $s) => $q->where('name', 'like', "%{$s}%"))
            ->orderBy('name');

        return isset($data['page']) ? $query->paginate(10) : ['data' => $query->get()];
    }

    public function showRole(int $id)
    {
        return $this->roleQuery()->with('permissions:id,name')->findOrFail($id);
    }

    public function storeRole(Request $request)
    {
        Role::create($this->roleData($request) + ['guard_name' => 'web']);

        return response()->noContent(201);
    }

    public function updateRole(Request $request, int $id)
    {
        $role = $this->findRole($id);
        $data = $this->roleData($request, $role);
        abort_if(in_array($role->name, self::SYSTEM) && $data['name'] !== $role->name, 422, 'System roles cannot be renamed.');
        $role->forceFill($data)->save();

        return response()->noContent();
    }

    public function destroyRole(int $id)
    {
        $role = $this->findRole($id);
        abort_if(in_array($role->name, self::SYSTEM), 422, 'System roles cannot be deleted.');
        abort_if(DB::table(config('permission.table_names.model_has_roles'))->where('role_id', $id)->exists(), 422, 'This role still has assigned users.');
        $role->delete();

        return response()->noContent();
    }

    public function rolePermissions(int $id)
    {
        return ['data' => $this->findRole($id)->permissions()->pluck('id')];
    }

    public function syncRolePermissions(Request $request, int $id)
    {
        $data = $request->validate([
            'permissions' => ['present', 'array'],
            'permissions.*' => ['integer', 'distinct', Rule::exists('permissions', 'id')->where('guard_name', 'web')],
        ]);

        DB::transaction(fn () => $this->findRole($id)->syncPermissions(
            Permission::whereIn('id', $data['permissions'])->get()
        ));

        return response()->noContent();
    }

    public function permissions()
    {
        return ['data' => Permission::where('guard_name', 'web')->with('roles:id,name')->withCount('roles')->orderBy('name')->get()];
    }

    public function storePermission(Request $request)
    {
        Permission::create($this->permissionData($request) + ['guard_name' => 'web']);

        return response()->noContent(201);
    }

    public function updatePermission(Request $request, int $id)
    {
        $permission = Permission::where('guard_name', 'web')->findOrFail($id);
        $permission->forceFill($this->permissionData($request, $permission))->save();

        return response()->noContent();
    }

    public function destroyPermission(int $id)
    {
        $permission = Permission::where('guard_name', 'web')->findOrFail($id);
        abort_if($permission->roles()->exists()
            || DB::table(config('permission.table_names.model_has_permissions'))->where('permission_id', $id)->exists(),
            422, 'This permission is still assigned.');
        $permission->delete();

        return response()->noContent();
    }

    private function roleQuery()
    {
        // Counted directly: under auth:sanctum, Spatie's users() relation can resolve the wrong guard
        return Role::where('guard_name', 'web')->withCount('permissions')->addSelect([
            'users_count' => DB::table(config('permission.table_names.model_has_roles'))
                ->selectRaw('count(*)')->whereColumn('role_id', 'roles.id'),
        ]);
    }

    private function findRole(int $id): Role
    {
        return Role::where('guard_name', 'web')->findOrFail($id);
    }

    private function roleData(Request $request, ?Role $role = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:50', 'regex:/^[a-z0-9_ -]+$/', Rule::unique('roles')->where('guard_name', 'web')->ignore($role?->id)],
            'description' => ['nullable', 'string', 'max:255'],
        ], ['name.regex' => 'Use lowercase letters, numbers, spaces, hyphens or underscores.']);
    }

    private function permissionData(Request $request, ?Permission $permission = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:100', Rule::unique('permissions')->where('guard_name', 'web')->ignore($permission?->id)],
            'description' => ['nullable', 'string', 'max:255'],
        ]);
    }
}