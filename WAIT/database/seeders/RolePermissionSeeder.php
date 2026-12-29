<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionSeeder extends Seeder
{
    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $permissions = [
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

        foreach ($permissions as $permission) {
            Permission::findOrCreate($permission);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $roles = [
            'Requestee',
            'Personnel',
            'Admin',
            'Manager',
            'Super Admin',
        ];

        foreach ($roles as $role) {
            Role::findOrCreate($role);
        }

        Role::findByName('Requestee')->syncPermissions([
            'requests.submit',
            'requests.view-own',
        ]);

        Role::findByName('Personnel')->syncPermissions([
            'requests.view-all',
            'requests.update-assigned',
            'requests.complete',
        ]);

        Role::findByName('Admin')->syncPermissions([
            'requests.view-all',
            'requests.assign',
            'requests.manage',
            'users.manage',
            'roles.manage',
            'permissions.manage',
            'dashboards.view',
            'reports.view',
        ]);

        Role::findByName('Manager')->syncPermissions([
            'requests.view-all',
            'requests.priority-review',
            'dashboards.view',
            'reports.view',
        ]);

        Role::findByName('Super Admin')->givePermissionTo('configuration.manage');

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
