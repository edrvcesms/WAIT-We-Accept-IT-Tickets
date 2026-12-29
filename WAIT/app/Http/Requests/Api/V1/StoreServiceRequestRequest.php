<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1;

use App\Models\Priority;
use App\Models\Severity;
use App\Models\SystemSetting;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreServiceRequestRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $settings = SystemSetting::generalOptions();
        $defaults = [];

        if (! $this->filled('request_type_id') && $settings['default_category_id'] !== null) {
            $defaults['request_type_id'] = $settings['default_category_id'];
        }

        if (! $this->filled('severity_id') && ! $this->filled('priority_id') && $settings['default_priority_id'] !== null) {
            $priority = Priority::query()
                ->whereKey($settings['default_priority_id'])
                ->where('is_active', true)
                ->first();
            $severityId = $priority
                ? Severity::query()->where('code', $priority->code)->where('is_active', true)->value('id')
                : null;

            if ($severityId !== null) {
                $defaults['severity_id'] = $severityId;
            }
        }

        if ($defaults !== []) {
            $this->merge($defaults);
        }
    }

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
            'request_type_id' => ['required', 'integer', Rule::exists('request_types', 'id')->where('is_active', true)],
            'request_subtype_id' => [
                'nullable',
                'integer',
                Rule::exists('request_subtypes', 'id')
                    ->where('request_type_id', $this->input('request_type_id'))
                    ->where('is_active', true),
            ],
            'division_id' => ['required', 'integer', Rule::exists('divisions', 'id')->where('is_active', true)],
            'section_id' => ['required', 'integer', Rule::exists('sections', 'id')->where('is_active', true)],
            'priority_id' => ['nullable', 'required_without:severity_id', 'integer', Rule::exists('priorities', 'id')->where('is_active', true)],
            'severity_id' => ['nullable', 'required_without:priority_id', 'integer', Rule::exists('severities', 'id')->where('is_active', true)],
            'description' => ['required', 'string'],
            'requester_name' => ['sometimes', 'string', 'max:150'],
            'requester_email' => ['sometimes', 'email', 'max:255'],
            'attachments' => ['sometimes', 'array', 'max:'.$attachmentOptions['max_files_per_request']],
            'attachments.*' => [
                'file',
                'mimes:'.implode(',', $attachmentOptions['allowed_file_types']),
                'max:'.($attachmentOptions['max_file_size_mb'] * 1024),
            ],
        ];
    }
}
