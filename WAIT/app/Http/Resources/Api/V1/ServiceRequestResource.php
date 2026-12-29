<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use App\Models\RequestAttachment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ServiceRequestResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $data = [
            'id' => $this->id,
            'job_order_number' => $this->job_order_number,
            'requester_id' => $this->requester_id,
            'request_type_id' => $this->request_type_id,
            'request_subtype_id' => $this->request_subtype_id,
            'division_id' => $this->division_id,
            'section_id' => $this->section_id,
            'requester_name' => $this->requester_name,
            'requester_email' => $this->requester_email,
            'severity_id' => $this->severity_id,
            'selected_priority_id' => $this->selected_priority_id,
            'effective_priority_id' => $this->effective_priority_id,
            'current_status_id' => $this->current_status_id,
            'description' => $this->description,
            'priority_review_status' => $this->priority_review_status,
            'priority_reviewed_by' => $this->priority_reviewed_by,
            'priority_reviewed_at' => $this->priority_reviewed_at,
            'priority_review_reason' => $this->priority_review_reason,
            'submitted_at' => $this->submitted_at,
            'response_due_at' => $this->response_due_at,
            'assigned_at' => $this->assigned_at,
            'started_at' => $this->started_at,
            'accomplished_at' => $this->accomplished_at,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
            'requester' => $this->whenLoaded('requester', fn () => $this->requester?->toArray()),
            'request_type' => $this->whenLoaded('requestType', fn () => $this->requestType?->toArray()),
            'subtype' => $this->whenLoaded('subtype', fn () => $this->subtype?->toArray()),
            'division' => $this->whenLoaded('division', fn () => $this->division?->toArray()),
            'section' => $this->whenLoaded('section', fn () => $this->section?->toArray()),
            'status' => $this->whenLoaded('status', fn () => $this->status?->toArray()),
            'severity' => $this->whenLoaded('severity', fn () => $this->severity?->toArray()),
            'selected_priority' => $this->whenLoaded('selectedPriority', fn () => $this->selectedPriority?->toArray()),
            'effective_priority' => $this->whenLoaded('effectivePriority', fn () => $this->effectivePriority?->toArray()),
            'assignments' => $this->whenLoaded('assignments', fn () => $this->assignments->toArray()),
            'resolution' => $this->whenLoaded('resolution', fn () => $this->resolution?->toArray()),
            'feedback' => $this->whenLoaded('feedback', fn () => $this->feedback?->toArray()),
            'followups' => $this->whenLoaded('followups', fn () => $this->followups->toArray()),
            'status_histories' => $this->whenLoaded('statusHistories', fn () => $this->statusHistories->toArray()),
        ];

        if ($this->resource->relationLoaded('attachments')) {
            $data['attachments'] = $this->resource->attachments
                ->map(function (RequestAttachment $attachment): array {
                    $data = [
                        'id' => $attachment->id,
                        'original_name' => $attachment->original_name,
                        'mime_type' => $attachment->mime_type,
                        'size' => $attachment->size,
                        'category' => $attachment->category,
                        'created_at' => $attachment->created_at,
                    ];

                    if ($attachment->relationLoaded('uploadedBy')) {
                        $data['uploader'] = $attachment->uploadedBy?->only(['id', 'name']);
                    }

                    return $data;
                })
                ->all();
        }

        return $data;
    }
}
