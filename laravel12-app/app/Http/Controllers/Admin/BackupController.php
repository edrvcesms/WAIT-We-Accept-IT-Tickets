<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Validation\Rule;

class BackupController extends Controller
{
    public function index()
    {
        $settings = DB::table('system_settings')->whereIn('key', ['backup_frequency', 'backup_time'])->pluck('value', 'key');

        return [
            'data' => collect(File::glob(storage_path('app/backups/*.sql')))->sortDesc()->values()
                ->map(fn ($path) => ['name' => basename($path), 'size' => filesize($path)]),
            'schedule' => [
                'frequency' => json_decode($settings['backup_frequency'] ?? '"off"'),
                'time' => json_decode($settings['backup_time'] ?? '"00:00"'),
            ],
        ];
    }

    public function store()
    {
        abort_if(Artisan::call('db:backup') !== 0, 422, 'The backup failed. Check the Laravel log for the reason.');

        return response()->noContent(201);
    }

    public function schedule(Request $request)
    {
        $data = $request->validate([
            'frequency' => ['required', Rule::in(['off', 'daily', 'weekly'])],
            'time' => ['required', 'date_format:H:i'],
        ]);

        foreach ($data as $key => $value) {
            DB::table('system_settings')->updateOrInsert(['key' => "backup_$key"], ['value' => json_encode($value)]);
        }

        return response()->noContent();
    }

    public function download(string $file)
    {
        return response()->download($this->path($file));
    }

    public function destroy(string $file)
    {
        File::delete($this->path($file));

        return response()->noContent();
    }

    // Only names this system creates, which blocks access to other files
    private function path(string $file): string
    {
        $path = storage_path("app/backups/$file");
        abort_unless(preg_match('/\Abackup-[0-9_-]+\.sql\z/', $file) && File::exists($path), 404);

        return $path;
    }
}