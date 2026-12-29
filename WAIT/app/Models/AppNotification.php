<?php

namespace App\Models;

use App\Events\NotificationCreated;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AppNotification extends Model
{
    protected $table = 'notifications';

    protected $fillable = ['recipient_id', 'type', 'title', 'message', 'subject_type', 'subject_id', 'read_at', 'sent_at'];

    protected function casts(): array
    {
        return ['read_at' => 'datetime', 'sent_at' => 'datetime'];
    }

    protected static function booted(): void
    {
        static::created(static function (self $notification): void {
            event(new NotificationCreated(
                (int) $notification->getKey(),
                (int) $notification->recipient_id,
            ));
        });
    }

    public function recipient(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recipient_id');
    }
}
