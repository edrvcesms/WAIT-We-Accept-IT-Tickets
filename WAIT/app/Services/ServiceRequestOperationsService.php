<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\AuditLog;
use App\Models\RequestFeedback;
use App\Models\RequestFollowup;
use App\Models\ServiceRequest;
use App\Models\User;

class ServiceRequestOperationsService
{
    public function __construct(
        private readonly AppNotificationService $notificationService,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function reviewPriority(ServiceRequest $serviceRequest, User $actor, array $data, ?string $ip, ?string $userAgent, string $requestId): ServiceRequest
    {
        $serviceRequest->update([
            'priority_review_status' => $data['decision'],
            'effective_priority_id' => $data['effective_priority_id'] ?? $serviceRequest->selected_priority_id,
            'priority_reviewed_by' => $actor->id,
            'priority_reviewed_at' => now(),
            'priority_review_reason' => $data['reason'] ?? null,
        ]);

        AuditLog::query()->create([
            'actor_id' => $actor->id,
            'action' => 'request.priority_review',
            'auditable_type' => ServiceRequest::class,
            'auditable_id' => $serviceRequest->id,
            'new_values' => $data,
            'ip_address' => $ip,
            'user_agent' => $userAgent,
            'request_id' => $requestId,
            'created_at' => now(),
        ]);

        return $serviceRequest->fresh();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function submitFeedback(ServiceRequest $serviceRequest, User $actor, array $data): RequestFeedback
    {
        abort_if(
            (int) $serviceRequest->requester_id !== (int) $actor->id,
            403,
            'Only the requester may submit feedback.',
        );
        abort_if(
            $serviceRequest->status()->value('code') !== 'accomplished',
            409,
            'Feedback can only be submitted for accomplished requests.',
        );

        return RequestFeedback::query()->updateOrCreate(
            ['request_id' => $serviceRequest->id],
            [
                'requester_id' => $actor->id,
                'rating' => $data['rating'],
                'comment' => $data['comment'] ?? null,
                'submitted_at' => now(),
            ],
        );
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function followup(ServiceRequest $serviceRequest, User $actor, array $data): RequestFollowup
    {
        abort_if(
            (int) $serviceRequest->requester_id !== (int) $actor->id,
            403,
            'Only the requester may follow up on this request.',
        );
        abort_if(
            $serviceRequest->status()->value('code') === 'accomplished',
            409,
            'Completed requests cannot be followed up.',
        );
        abort_if(
            $serviceRequest->submitted_at->isAfter(now()->subHours(8)),
            409,
            'Follow-up is available 8 hours after submission.',
        );

        $assignment = $serviceRequest->assignments()->where('is_current', true)->first();
        abort_if($assignment === null, 409, 'There is no assigned personnel to notify yet.');

        $lastFollowup = $serviceRequest->followups()
            ->where('created_by', $actor->id)
            ->latest('notified_at')
            ->first();
        abort_if(
            $lastFollowup?->notified_at?->isAfter(now()->subHours(8)),
            409,
            'Another follow-up can be sent 8 hours after the previous one.',
        );

        $message = $data['message'] ?? 'The requestee is following up on this unattended request.';
        $followup = RequestFollowup::query()->create([
            'request_id' => $serviceRequest->id,
            'created_by' => $actor->id,
            'personnel_profile_id' => $assignment->personnel_profile_id,
            'message' => $message,
            'notified_at' => now(),
        ]);

        $personnelUserId = $assignment->personnelProfile?->user_id;
        if ($personnelUserId) {
            $this->notificationService->send(
                [$personnelUserId],
                'followup',
                'request.followup',
                'Request follow-up',
                $message,
                ServiceRequest::class,
                (int) $serviceRequest->id,
            );
        }

        return $followup;
    }
}
