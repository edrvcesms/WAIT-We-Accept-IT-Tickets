<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\PersonnelAvailability;
use App\Models\PersonnelExpertise;
use App\Models\PersonnelProfile;
use App\Models\RequestSubtype;
use App\Models\RequestType;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;

class UserRoleSeeder extends Seeder
{
    public function run(): void
    {
        $users = [
            ['Requestee User', 'requestee@example.com', 'Requestee'],
            ['Maria Santos', 'maria.requestee@example.com', 'Requestee'],
            ['Juan Dela Cruz', 'juan.requestee@example.com', 'Requestee'],
            ['Ana Reyes', 'ana.requestee@example.com', 'Requestee'],
            ['Carlos Mendoza', 'carlos.requestee@example.com', 'Requestee'],
            ['Personnel User', 'personnel@example.com', 'Personnel'],
            ['Hardware Personnel', 'hardware.personnel@example.com', 'Personnel'],
            ['Network Personnel', 'network.personnel@example.com', 'Personnel'],
            ['Software Personnel', 'software.personnel@example.com', 'Personnel'],
            ['Account Personnel', 'account.personnel@example.com', 'Personnel'],
            ['Admin User', 'admin@example.com', 'Admin'],
            ['Manager User', 'manager@example.com', 'Manager'],
            ['Super Admin User', 'superadmin@example.com', 'Super Admin'],
        ];

        foreach ($users as [$name, $email, $role]) {
            $user = User::query()->updateOrCreate(
                ['email' => $email],
                [
                    'name' => $name,
                    'password' => Hash::make('password'),
                    'email_verified_at' => now(),
                ],
            );

            $user->syncRoles([Role::findOrCreate($role)]);

            if ($role === 'Personnel') {
                $profile = PersonnelProfile::query()->updateOrCreate(
                    ['user_id' => $user->id],
                    ['is_active' => true],
                );

                PersonnelAvailability::query()->updateOrCreate(
                    ['personnel_profile_id' => $profile->id],
                    [
                        'status' => 'available',
                        'reason' => 'Development seed',
                        'changed_by' => $user->id,
                        'changed_at' => now(),
                    ],
                );

                PersonnelExpertise::query()->where('personnel_profile_id', $profile->id)->delete();

                $expertiseCodes = match ($email) {
                    'hardware.personnel@example.com' => ['hardware' => ['laptop', 'desktop', 'printer']],
                    'network.personnel@example.com' => ['network' => ['internet', 'local-network', 'wifi', 'vpn']],
                    'software.personnel@example.com' => ['software' => ['operating-system', 'office-app', 'research-software']],
                    'account.personnel@example.com' => ['account' => ['password-reset', 'new-account', 'permission-role']],
                    default => [],
                };

                foreach ($expertiseCodes as $typeCode => $subtypeCodes) {
                    $type = RequestType::query()->where('code', $typeCode)->first();
                    if (! $type) {
                        continue;
                    }

                    foreach ($subtypeCodes as $subtypeCode) {
                        $subtype = RequestSubtype::query()->where('request_type_id', $type->id)->where('code', $subtypeCode)->first();
                        if (! $subtype) {
                            continue;
                        }

                        PersonnelExpertise::query()->updateOrCreate([
                            'personnel_profile_id' => $profile->id,
                            'request_type_id' => $type->id,
                            'request_subtype_id' => $subtype->id,
                        ]);
                    }
                }
            }
        }
    }
}
