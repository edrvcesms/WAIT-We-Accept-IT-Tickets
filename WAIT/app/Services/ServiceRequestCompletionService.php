<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\RequestAssignment;
use App\Models\RequestAttachment;
use App\Models\RequestResolution;
use App\Models\RequestStatus;
use App\Models\RequestStatusHistory;
use App\Models\ServiceRequest;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

class ServiceRequestCompletionService
{
    public function __construct(
        private readonly AppNotificationService $notificationService,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     * @param  array<int, UploadedFile>  $attachments
     */
    public function complete(
        ServiceRequest $serviceRequest,
        User $actor,
        array $data,
        array $attachments,
    ): ServiceRequest {
        $accomplished = RequestStatus::query()->where('code', 'accomplished')->firstOrFail();
        $assignment = RequestAssignment::query()
            ->where('request_id', $serviceRequest->id)
            ->where('is_current', true)
            ->firstOrFail();

        abort_if(
            (int) $assignment->personnelProfile?->user_id !== (int) $actor->id,
            403,
            'Only the assigned personnel may complete this request.',
        );

        DB::transaction(function () use ($serviceRequest, $actor, $data, $attachments, $accomplished, $assignment): void {
            RequestResolution::query()->create([
                'request_id' => $serviceRequest->id,
                'personnel_profile_id' => $assignment->personnel_profile_id,
                'resolution_details' => $data['resolution_details'],
                'recommendation' => $data['recommendation'] ?? null,
                'completed_at' => now(),
            ]);

            foreach ($attachments as $file) {
                $path = $file->store('request-attachments/'.$serviceRequest->id, 'local');
                RequestAttachment::query()->create([
                    'request_id' => $serviceRequest->id,
                    'uploaded_by' => $actor->id,
                    'original_name' => $file->getClientOriginalName(),
                    'disk' => 'local',
                    'storage_path' => $path,
                    'mime_type' => $file->getMimeType() ?? 'application/octet-stream',
                    'size' => $file->getSize(),
                    'category' => 'completion',
                ]);
            }

            $fromStatusId = $serviceRequest->current_status_id;
            $serviceRequest->update([
                'current_status_id' => $accomplished->id,
                'accomplished_at' => now(),
            ]);
            $assignment->update(['is_current' => false, 'ended_at' => now()]);
            $assignment->personnelProfile()->update(['current_request_id' => null]);

            RequestStatusHistory::query()->create([
                'request_id' => $serviceRequest->id,
                'from_status_id' => $fromStatusId,
                'to_status_id' => $accomplished->id,
                'actor_id' => $actor->id,
                'occurred_at' => now(),
            ]);
        });

        $this->notificationService->send(
            [$serviceRequest->requester_id],
            'status',
            'request.completed',
            'Request accomplished',
            "Request {$serviceRequest->job_order_number} has been completed.",
            ServiceRequest::class,
            (int) $serviceRequest->id,
        );

        return $serviceRequest->fresh(['status', 'resolution', 'attachments']);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateStatus(ServiceRequest $serviceRequest, User $actor, array $data): ServiceRequest
    {
        $assignment = RequestAssignment::query()
            ->where('request_id', $serviceRequest->id)
            ->where('is_current', true)
            ->firstOrFail();

        abort_if(
            (int) $assignment->personnelProfile?->user_id !== (int) $actor->id,
            403,
            'Only assigned personnel may update this request.',
        );

        $inProgress = RequestStatus::query()->where('code', 'in_progress')->firstOrFail();
        $fromStatusId = $serviceRequest->current_status_id;

        DB::transaction(function () use ($serviceRequest, $actor, $data, $inProgress, $fromStatusId): void {
            $serviceRequest->update([
                'current_status_id' => $inProgress->id,
                'started_at' => $serviceRequest->started_at ?? now(),
            ]);

            RequestStatusHistory::query()->create([
                'request_id' => $serviceRequest->id,
                'from_status_id' => $fromStatusId,
                'to_status_id' => $inProgress->id,
                'actor_id' => $actor->id,
                'reason' => $data['reason'] ?? null,
                'occurred_at' => now(),
            ]);
        });

        return $serviceRequest->fresh(['status', 'statusHistories']);
    }
}
