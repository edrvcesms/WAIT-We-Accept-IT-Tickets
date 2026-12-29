<?php

namespace Database\Seeders;

use App\Models\Division;
use App\Models\RequestSubtype;
use App\Models\RequestType;
use App\Models\Section;
use Illuminate\Database\Seeder;

class CatalogSeeder extends Seeder
{
    public function run(): void
    {
        $research = Division::query()->updateOrCreate(
            ['code' => 'RND'],
            ['name' => 'Research and Development', 'is_active' => true],
        );
        $admin = Division::query()->updateOrCreate(
            ['code' => 'ADMN'],
            ['name' => 'Administrative Division', 'is_active' => true],
        );

        $sections = [
            ['IT Section', 'IT'],
            ['Human Resources Section', 'HR'],
            ['Procurement Section', 'PROC'],
        ];

        $sectionModels = [];
        foreach ($sections as [$name, $code]) {
            $sectionModels[$code] = Section::query()->updateOrCreate(
                ['code' => $code],
                ['name' => $name, 'is_active' => true],
            );
        }

        $sectionModels['IT']->divisions()->syncWithoutDetaching([$research->id, $admin->id]);
        $sectionModels['HR']->divisions()->syncWithoutDetaching([$admin->id]);
        $sectionModels['PROC']->divisions()->syncWithoutDetaching([$admin->id]);

        $hardware = RequestType::query()->updateOrCreate(
            ['code' => 'hardware'],
            ['name' => 'Hardware Maintenance', 'description' => 'Requests involving physical IT equipment.', 'is_active' => true],
        );
        $software = RequestType::query()->updateOrCreate(
            ['code' => 'software'],
            ['name' => 'Software Support', 'description' => 'Requests involving applications and software services.', 'is_active' => true],
        );
        $network = RequestType::query()->updateOrCreate(
            ['code' => 'network'],
            ['name' => 'Network and Connectivity', 'description' => 'Requests involving network access and connectivity.', 'is_active' => true],
        );
        $account = RequestType::query()->updateOrCreate(
            ['code' => 'account'],
            ['name' => 'Account and Access', 'description' => 'Requests involving accounts and access permissions.', 'is_active' => true],
        );

        $subtypes = [
            $hardware->id => [
                ['Laptop', 'laptop'],
                ['Desktop Computer', 'desktop'],
                ['Printer', 'printer'],
                ['Scanner', 'scanner'],
            ],
            $software->id => [
                ['Operating System', 'operating-system'],
                ['Office Application', 'office-app'],
                ['Specialized Research Software', 'research-software'],
            ],
            $network->id => [
                ['Internet Connection', 'internet'],
                ['Local Network', 'local-network'],
                ['Wi-Fi', 'wifi'],
                ['VPN', 'vpn'],
            ],
            $account->id => [
                ['Password Reset', 'password-reset'],
                ['New Account', 'new-account'],
                ['Permission or Role', 'permission-role'],
            ],
        ];

        foreach ($subtypes as $requestTypeId => $items) {
            foreach ($items as [$name, $code]) {
                RequestSubtype::query()->updateOrCreate(
                    ['request_type_id' => $requestTypeId, 'code' => $code],
                    ['name' => $name, 'is_active' => true],
                );
            }
        }
    }
}
