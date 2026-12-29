<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1;

use App\Models\SystemSetting;
use Illuminate\Foundation\Http\FormRequest;

class CompleteServiceRequestRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $attachmentOptions = SystemSetting::attachmentOptions();

        return [
            'resolution_details' => ['required', 'string'],
            'recommendation' => ['nullable', 'string'],
            'attachments' => ['required', 'array', 'min:1', 'max:'.$attachmentOptions['max_files_per_request']],
            'attachments.*' => [
                'required',
                'file',
                'mimes:'.implode(',', $attachmentOptions['allowed_file_types']),
                'max:'.($attachmentOptions['max_file_size_mb'] * 1024),
            ],
        ];
    }
}
