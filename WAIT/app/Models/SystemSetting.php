<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SystemSetting extends Model
{
    private const DEFAULT_ATTACHMENT_TYPES = ['docx', 'pdf', 'txt', 'jpg', 'jpeg', 'png'];

    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['key', 'value'];

    protected function casts(): array
    {
        return ['value' => 'array'];
    }

    public static function attachmentOptions(): array
    {
        $generalSetting = static::query()->find('general');
        $general = $generalSetting?->value ?? [];
        $legacy = static::query()->find('attachments')?->value ?? [];

        return [
            'max_file_size_mb' => $generalSetting
                ? (int) ($general['max_attachment_mb'] ?? 10)
                : (int) ($legacy['max_file_size_mb'] ?? 10),
            'max_files_per_request' => (int) ($general['max_files_per_request'] ?? $legacy['max_files_per_request'] ?? 5),
            'allowed_file_types' => $generalSetting
                ? static::parseFileTypes((string) ($general['allowed_file_types'] ?? implode(',', self::DEFAULT_ATTACHMENT_TYPES)))
                : ($legacy['allowed_file_types'] ?? self::DEFAULT_ATTACHMENT_TYPES),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function generalOptions(): array
    {
        $legacyAttachments = static::query()->find('attachments')?->value ?? [];
        $legacyTypes = $legacyAttachments['allowed_file_types'] ?? self::DEFAULT_ATTACHMENT_TYPES;
        if (is_array($legacyTypes)) {
            $legacyTypes = implode(',', $legacyTypes);
        }

        $defaults = [
            'app_name' => 'DOST-FPRDI WAIT',
            'app_description' => 'We Accept IT Tickets',
            'default_category_id' => null,
            'default_priority_id' => null,
            'default_status_id' => RequestStatus::query()->where('code', 'pending')->value('id'),
            'max_attachment_mb' => $legacyAttachments['max_file_size_mb'] ?? 10,
            'max_files_per_request' => $legacyAttachments['max_files_per_request'] ?? 5,
            'allowed_file_types' => $legacyTypes,
            'response_hours' => 24,
            'closed_from' => null,
            'closed_to' => null,
        ];

        return array_replace($defaults, static::query()->find('general')?->value ?? []);
    }

    /**
     * @return array<string, bool>
     */
    public static function notificationOptions(): array
    {
        $defaults = [
            'email_enabled' => false,
            'email_created' => false,
            'email_assigned' => false,
            'email_status' => false,
            'email_escalated' => false,
            'email_resolved' => false,
            'app_enabled' => true,
            'app_assigned' => true,
            'app_status' => true,
            'app_escalated' => true,
        ];

        return array_replace($defaults, static::query()->find('notifications')?->value ?? []);
    }

    /**
     * @return list<string>
     */
    private static function parseFileTypes(string $fileTypes): array
    {
        return array_values(array_filter(array_map(
            static fn (string $type): string => strtolower(trim($type)),
            explode(',', $fileTypes),
        )));
    }
}
