<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');



Schedule::command('db:backup')->everyMinute()->when(function () {
    $s = DB::table('system_settings')->whereIn('key', ['backup_frequency', 'backup_time'])
        ->pluck('value', 'key')->map(fn ($v) => json_decode($v));
    $now = now('Asia/Manila');

    return in_array($s->get('backup_frequency'), ['daily', 'weekly'])
        && $s->get('backup_time') === $now->format('H:i')
        && ($s->get('backup_frequency') === 'daily' || $now->isMonday());
});