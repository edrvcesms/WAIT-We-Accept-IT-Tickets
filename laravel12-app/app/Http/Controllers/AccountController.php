<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Spatie\Permission\Models\Role;

class AccountController extends Controller
{
    public function index(Request $request)
    {
        $f = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'role' => ['nullable', 'string'],
            'department' => ['nullable', 'string'],
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
        ]);

        $page = User::with('roles')
            ->when($f['search'] ?? null, fn ($q, $s) => $q->where(fn ($q) => $q
                ->where('name', 'like', "%{$s}%")
                ->orWhere('email', 'like', "%{$s}%")
                ->orWhere('employee_id', 'like', "%{$s}%")))
            ->when($f['role'] ?? null, fn ($q, $r) => $q->whereHas('roles', fn ($q) => $q->where('name', $r)))
            ->when($f['department'] ?? null, fn ($q, $d) => $q->where('department', $d))
            ->when($f['status'] ?? null, fn ($q, $s) => $q->where('is_active', $s === 'active'))
            ->latest('id')
            ->paginate(10);

        return [
            'data' => collect($page->items())->map(fn (User $u) => [
                ...$u->only('id', 'employee_id', 'first_name', 'middle_name', 'last_name', 'name', 'email', 'department', 'created_at'),
                'is_active' => (bool) $u->is_active,
                'role' => $u->roles->first()?->name,
            ]),
            'current_page' => $page->currentPage(),
            'last_page' => $page->lastPage(),
            'stats' => [
                'total' => User::count(),
                'active' => User::where('is_active', true)->count(),
                'inactive' => User::where('is_active', false)->count(),
            ],
            'roles' => Role::where('guard_name', 'web')->orderBy('name')->pluck('name'),
            'departments' => User::whereNotNull('department')->distinct()->orderBy('department')->pluck('department'),
        ];
    }

    public function store(Request $request)
    {
        return $this->save($request, new User);
    }

    public function update(Request $request, User $user)
    {
        return $this->save($request, $user);
    }

    public function status(Request $request, User $user)
    {
        $data = $request->validate(['is_active' => ['required', 'boolean']]);
        abort_if($user->is($request->user()), 422, 'You cannot change your own status.');

        $user->forceFill($data)->save();
        if (! $user->is_active) {
            $this->endSessions($user);
        }

        return response()->noContent();
    }

    public function resetPassword(Request $request, User $user)
    {
        abort_if($user->is($request->user()), 422, 'You cannot reset your own password here.');

        $password = Str::password(12);
        $user->forceFill(['password' => Hash::make($password)])->save();
        $this->endSessions($user);

        return ['password' => $password];
    }

    private function save(Request $request, User $user)
    {
        $data = $request->validate([
            'employee_id' => ['required', 'string', 'max:30', Rule::unique('users')->ignore($user)],
            'first_name' => ['required', 'string', 'max:80'],
            'middle_name' => ['nullable', 'string', 'max:80'],
            'last_name' => ['required', 'string', 'max:80'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users')->ignore($user)],
            'department' => ['required', 'string', 'max:150'],
            'role' => ['required', Rule::exists('roles', 'name')->where('guard_name', 'web')],
            'is_active' => ['required', 'boolean'],
        ]);

        if ($user->is($request->user())) {
            abort_if(! $data['is_active'] || ! $user->hasRole($data['role']), 422, 'You cannot change your own role or status.');
        }

        $isNew = ! $user->exists;
        $password = $isNew ? Str::password(12) : null;

        DB::transaction(function () use ($user, $data, $password) {
            $role = $data['role'];
            unset($data['role']);
            $data['name'] = implode(' ', array_filter([$data['first_name'], $data['middle_name'] ?? null, $data['last_name']]));
            if ($password) {
                $data['password'] = Hash::make($password);
            }
            $user->forceFill($data)->save();
            $user->syncRoles($role);
        });

        if (! $user->is_active) {
            $this->endSessions($user);
        }

        return response()->json(['password' => $password], $isNew ? 201 : 200);
    }

    private function endSessions(User $user): void
    {
        if (config('session.driver') === 'database') {
            DB::table('sessions')->where('user_id', $user->id)->delete();
        }
    }
}