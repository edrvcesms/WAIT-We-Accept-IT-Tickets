<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IndexServiceRequestsRequest extends FormRequest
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
        return [
            'search' => ['sometimes', 'nullable', 'string', 'max:100'],
            'division_id' => ['sometimes', 'nullable', 'integer', 'exists:divisions,id'],
            'section_id' => ['sometimes', 'nullable', 'integer', 'exists:sections,id'],
            'request_type_id' => ['sometimes', 'nullable', 'integer', 'exists:request_types,id'],
            'severity_id' => ['sometimes', 'nullable', 'integer', 'exists:severities,id'],
            'period' => ['sometimes', 'nullable', Rule::in(['daily', 'weekly', 'monthly'])],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
