<?php

namespace Database\Seeders;

use App\Models\Priority;
use App\Models\RequestStatus;
use App\Models\Severity;
use Illuminate\Database\Seeder;

class RequestWorkflowSeeder extends Seeder
{
    public function run(): void
    {
        foreach ([['Low', 'low', 1], ['Medium', 'medium', 2], ['High', 'high', 3]] as [$name, $code, $sortOrder]) {
            Severity::query()->updateOrCreate(
                ['code' => $code],
                ['name' => $name, 'sort_order' => $sortOrder, 'is_active' => true],
            );
        }

        Severity::query()->where('code', 'critical')->update(['is_active' => false]);

        foreach ([
            ['Low', 'low', false, 1, 0.25, '#16a34a'],
            ['Medium', 'medium', false, 2, 0.50, '#eab308'],
            ['High', 'high', true, 3, 1.00, '#dc2626'],
        ] as [$name, $code, $review, $sortOrder, $score, $color]) {
            Priority::query()->updateOrCreate(
                ['code' => $code],
                [
                    'name' => $name,
                    'requires_manager_review' => $review,
                    'sort_order' => $sortOrder,
                    'score' => $score,
                    'color' => $color,
                    'is_active' => true,
                ],
            );
        }

        Priority::query()->whereIn('code', ['common', 'critical'])->update(['is_active' => false]);

        foreach ([
            ['pending', 'Pending', false, '#eab308'],
            ['in_progress', 'In Progress', false, '#2563eb'],
            ['accomplished', 'Accomplished', true, '#16a34a'],
        ] as [$code, $name, $terminal, $color]) {
            RequestStatus::query()->updateOrCreate(
                ['code' => $code],
                ['name' => $name, 'is_terminal' => $terminal, 'color' => $color],
            );
        }
    }
}
