<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\AppNotification;
use App\Models\SystemSetting;

class AppNotificationService
{
    /**
     * @param  iterable<int>  $recipientIds
     */
    public function send(
        iterable $recipientIds,
        string $event,
        string $type,
        string $title,
        string $message,
        string $subjectType,
        int $subjectId,
    ): void {
        $settings = SystemSetting::notificationOptions();
        if (! $settings['app_enabled']) {
            return;
        }

        $eventSetting = 'app_'.$event;
        if (array_key_exists($eventSetting, $settings) && ! $settings[$eventSetting]) {
            return;
        }

        foreach (collect($recipientIds)->unique() as $recipientId) {
            AppNotification::query()->create([
                'recipient_id' => (int) $recipientId,
                'type' => $type,
                'title' => $title,
                'message' => $message,
                'subject_type' => $subjectType,
                'subject_id' => $subjectId,
                'sent_at' => now(),
            ]);
        }
    }
}
