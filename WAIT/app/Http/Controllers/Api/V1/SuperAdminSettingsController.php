<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\SystemSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class SuperAdminSettingsController extends Controller
{
    private const ALLOWED_ATTACHMENT_TYPES = ['doc', 'docx', 'pdf', 'txt', 'jpg', 'jpeg', 'png', 'xls', 'xlsx'];

    public function show(): JsonResponse
    {
        return response()->json(['data' => [
            'attachments' => SystemSetting::attachmentOptions(),
        ]]);
    }

    public function updateAttachments(Request $request): JsonResponse
    {
        $data = $request->validate([
            'max_file_size_mb' => ['required', 'integer', 'min:1', 'max:50'],
            'max_files_per_request' => ['required', 'integer', 'min:1', 'max:10'],
            'allowed_file_types' => ['required', 'array', 'min:1', 'max:10'],
            'allowed_file_types.*' => ['required', 'string', Rule::in(self::ALLOWED_ATTACHMENT_TYPES), 'distinct'],
        ]);

        SystemSetting::query()->updateOrCreate(
            ['key' => 'attachments'],
            ['value' => $data],
        );

        return response()->json(['data' => [
            'attachments' => SystemSetting::attachmentOptions(),
        ]]);
    }
}
