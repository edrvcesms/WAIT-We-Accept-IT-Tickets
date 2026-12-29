<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\RequestQueue;
use App\Models\ServiceRequest;
use App\Models\User;

class ServiceRequestQueueService
{
    public function __construct(
        private readonly RequestAssignmentService $assignmentService,
    ) {}

    public function startQueuedRequest(ServiceRequest $serviceRequest, User $actor): ServiceRequest
    {
        $profile = $actor->personnelProfile()->with('availability')->firstOrFail();

        if ($profile->availability?->status !== 'available') {
            abort(409, 'Personnel is not available.');
        }
        if ($profile->current_request_id !== null) {
            abort(409, 'Personnel already has an active assigned request.');
        }

        $expertise = $profile->expertise()->get(['request_type_id', 'request_subtype_id']);
        $hasExpertise = $expertise->contains(function ($item) use ($serviceRequest): bool {
            if ((int) $item->request_type_id !== (int) $serviceRequest->request_type_id) {
                return false;
            }

            return $item->request_subtype_id === null
                || (int) $item->request_subtype_id === (int) $serviceRequest->request_subtype_id;
        });

        if (! $hasExpertise) {
            abort(403, 'Personnel does not have expertise for this request.');
        }

        $queue = RequestQueue::query()
            ->where('request_id', $serviceRequest->id)
            ->where('status', 'waiting')
            ->firstOrFail();

        $highestPriorityHead = RequestQueue::query()
            ->matchingPersonnelExpertise($expertise)
            ->join('priorities as selected_priorities', 'selected_priorities.id', '=', 'queued_requests.selected_priority_id')
            ->where('request_queues.status', 'waiting')
            ->select('request_queues.*')
            ->orderByDesc('selected_priorities.requires_manager_review')
            ->orderByDesc('selected_priorities.sort_order')
            ->orderBy('request_queues.entered_at')
            ->first();

        if (! $highestPriorityHead || (int) $highestPriorityHead->request_id !== (int) $serviceRequest->id) {
            abort(409, 'Only the highest-priority waiting request can be started.');
        }

        $assignedRequest = $this->assignmentService->assign($serviceRequest, $profile, (int) $actor->id);
        $queue->update(['status' => 'assigned', 'processed_at' => now()]);

        return $assignedRequest->load(['status', 'assignments']);
    }
}
