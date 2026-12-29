<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Process;

class BackupDatabase extends Command
{
    protected $signature = 'db:backup';
    protected $description = 'Back up the MySQL database';

    public function handle(): int
    {
        $db = config('database.connections.' . config('database.default'));
        File::ensureDirectoryExists($dir = storage_path('app/backups'));
        $file = $dir . '/backup-' . now('Asia/Manila')->format('Y-m-d_His') . '.sql';

        // The password goes in an environment variable, not on the command line
        $result = Process::env(['MYSQL_PWD' => (string) $db['password']])->timeout(280)->run([
            $db['dump_path'] ?? 'mysqldump',
            '--host=' . $db['host'], '--port=' . $db['port'], '--user=' . $db['username'],
            '--single-transaction', '--result-file=' . $file, $db['database'],
        ]);

        if ($result->failed()) {
            File::delete($file);
            logger()->error('Backup failed: ' . $result->errorOutput());
            $this->error($result->errorOutput());

            return self::FAILURE;
        }

        // Keep the 14 newest
        collect(File::glob("$dir/*.sql"))->sortDesc()->slice(14)->each(fn ($old) => File::delete($old));
        $this->info('Backup created.');

        return self::SUCCESS;
    }
}