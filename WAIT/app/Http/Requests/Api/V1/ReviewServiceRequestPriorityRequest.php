<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReviewServiceRequestPriorityRequest extends FormRequest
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
            'decision' => ['required', 'in:approved,changed,rejected'],
            'effective_priority_id' => [
                'required_if:decision,approved,changed',
                'integer',
                Rule::exists('priorities', 'id')->where('is_active', true),
            ],
            'reason' => ['nullable', 'string'],
        ];
    }
}
