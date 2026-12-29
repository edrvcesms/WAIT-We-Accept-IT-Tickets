<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\SystemSetting;
use App\Services\DatabaseBackupService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SuperAdminBackupController extends Controller
{
    public function index(): JsonResponse
    {
        $disk = Storage::disk('local');
        $files = collect($disk->files('backups'))
            ->filter(fn (string $path): bool => preg_match('/^backups\/wait-backup-[0-9]{8}-[0-9]{6}-[a-f0-9]{6}\.sql$/', $path) === 1)
            ->map(fn (string $path): array => [
                'name' => basename($path),
                'size' => $disk->size($path),
                'created_at' => $disk->lastModified($path),
            ])
            ->sortByDesc('created_at')
            ->values();

        return response()->json([
            'data' => $files,
            'schedule' => $this->scheduleOptions(),
            'driver' => config('database.default'),
        ]);
    }

    public function create(DatabaseBackupService $backupService): JsonResponse
    {
        $filename = $backupService->create();

        return response()->json(['data' => ['name' => $filename]], 201);
    }

    public function download(string $filename): StreamedResponse
    {
        $path = $this->backupPath($filename);
        abort_unless(Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->download($path, $filename);
    }

    public function destroy(string $filename): JsonResponse
    {
        $path = $this->backupPath($filename);
        abort_unless(Storage::disk('local')->exists($path), 404);
        Storage::disk('local')->delete($path);

        return response()->json(['message' => 'Backup deleted.']);
    }

    public function updateSchedule(Request $request): JsonResponse
    {
        abort_unless(DB::connection()->getDriverName() === 'mysql', 503, 'Automated backups are currently supported only for MySQL databases.');

        $data = $request->validate([
            'frequency' => ['required', Rule::in(['disabled', 'daily', 'weekly'])],
            'time' => ['required', 'date_format:H:i'],
            'day_of_week' => ['required_if:frequency,weekly', 'nullable', 'integer', 'between:0,6'],
        ]);

        $setting = SystemSetting::query()->find('backup_schedule') ?? new SystemSetting(['key' => 'backup_schedule']);
        $setting->value = [
            'frequency' => $data['frequency'],
            'time' => $data['time'],
            'day_of_week' => $data['day_of_week'] ?? 1,
        ];
        $setting->save();

        return response()->json(['data' => ['schedule' => $setting->value]]);
    }

    private function scheduleOptions(): array
    {
        return array_replace(
            ['frequency' => 'disabled', 'time' => '02:00', 'day_of_week' => 1],
            SystemSetting::query()->find('backup_schedule')?->value ?? [],
        );
    }

    private function backupPath(string $filename): string
    {
        abort_unless(preg_match('/^wait-backup-[0-9]{8}-[0-9]{6}-[a-f0-9]{6}\.sql$/', $filename) === 1, 404);

        return 'backups/'.$filename;
    }
}
