<?php

use App\Models\SystemSetting;
use App\Services\DatabaseBackupService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;
use Illuminate\Support\Facades\Schema;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('wait:backup', function (DatabaseBackupService $backupService): void {
    $filename = $backupService->create();
    $this->info("Backup created: {$filename}");
})->purpose('Create a private database backup');

Schedule::call(function (): void {
    app(DatabaseBackupService::class)->create();
    SystemSetting::query()->updateOrCreate(
        ['key' => 'backup_schedule_last_run'],
        ['value' => ['minute' => now()->format('Y-m-d H:i')]],
    );
})
    ->everyMinute()
    ->name('wait-scheduled-database-backup')
    ->withoutOverlapping()
    ->when(function (): bool {
        if (! Schema::hasTable('system_settings')) {
            return false;
        }

        $schedule = SystemSetting::query()->find('backup_schedule')?->value ?? [];
        $now = now();
        if ($now->format('H:i') !== ($schedule['time'] ?? '02:00')) {
            return false;
        }

        $frequency = $schedule['frequency'] ?? 'disabled';
        $matchesSchedule = match ($frequency) {
            'daily' => true,
            'weekly' => $now->dayOfWeek === (int) ($schedule['day_of_week'] ?? 1),
            default => false,
        };
        $lastRun = SystemSetting::query()->find('backup_schedule_last_run')?->value ?? [];

        return $matchesSchedule && ($lastRun['minute'] ?? null) !== $now->format('Y-m-d H:i');
    });
