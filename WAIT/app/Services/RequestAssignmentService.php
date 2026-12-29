<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\PersonnelProfile;
use App\Models\RequestAssignment;
use App\Models\RequestStatus;
use App\Models\RequestStatusHistory;
use App\Models\ServiceRequest;
use Illuminate\Support\Facades\DB;

class RequestAssignmentService
{
    public function __construct(
        private readonly AppNotificationService $notificationService,
    ) {}

    public function assign(ServiceRequest $serviceRequest, PersonnelProfile $personnel, int $actorId): ServiceRequest
    {
        $assignedRequest = DB::transaction(function () use ($serviceRequest, $personnel, $actorId): ServiceRequest {
            $personnel = PersonnelProfile::query()->with('availability')->lockForUpdate()->findOrFail($personnel->id);
            $serviceRequest = ServiceRequest::query()->lockForUpdate()->findOrFail($serviceRequest->id);

            if ($personnel->availability?->status !== 'available') {
                abort(409, 'Personnel is not available.');
            }
            if ($personnel->current_request_id !== null) {
                abort(409, 'Personnel already has an active assigned request.');
            }
            $inProgress = RequestStatus::query()->where('code', 'in_progress')->firstOrFail();
            $fromStatusId = $serviceRequest->current_status_id;

            RequestAssignment::query()->create([
                'request_id' => $serviceRequest->id,
                'personnel_profile_id' => $personnel->id,
                'assigned_by' => $actorId,
                'assigned_at' => now(),
                'is_current' => true,
            ]);

            $serviceRequest->update([
                'current_status_id' => $inProgress->id,
                'assigned_at' => now(),
                'started_at' => now(),
            ]);
            $personnel->update(['current_request_id' => $serviceRequest->id]);

            RequestStatusHistory::query()->create([
                'request_id' => $serviceRequest->id,
                'from_status_id' => $fromStatusId,
                'to_status_id' => $inProgress->id,
                'actor_id' => $actorId,
                'occurred_at' => now(),
            ]);

            return $serviceRequest;
        });

        $this->notificationService->send(
            [$personnel->user_id],
            'assigned',
            'request.assigned',
            'Request assigned',
            "Request {$assignedRequest->job_order_number} has been assigned to you.",
            ServiceRequest::class,
            (int) $assignedRequest->id,
        );
        $this->notificationService->send(
            [$assignedRequest->requester_id],
            'status',
            'request.status',
            'Request in progress',
            "Request {$assignedRequest->job_order_number} is now in progress.",
            ServiceRequest::class,
            (int) $assignedRequest->id,
        );

        return $assignedRequest;
    }

    public function assignById(ServiceRequest $serviceRequest, int $personnelProfileId, int $actorId): ServiceRequest
    {
        $personnel = PersonnelProfile::query()->findOrFail($personnelProfileId);

        return $this->assign($serviceRequest, $personnel, $actorId);
    }

    public function autoAssign(ServiceRequest $serviceRequest, int $actorId): ServiceRequest
    {
        $personnel = $this->findEligible($serviceRequest);

        return $this->assign($serviceRequest, $personnel, $actorId);
    }

    public function findEligible(ServiceRequest $serviceRequest): PersonnelProfile
    {
        $query = PersonnelProfile::query()
            ->where('is_active', true)
            ->whereNull('current_request_id')
            ->whereHas('availability', fn ($query) => $query->where('status', 'available'));

        $query->whereHas('expertise', function ($query) use ($serviceRequest): void {
            $query->where('request_type_id', $serviceRequest->request_type_id)
                ->where(function ($subtypeQuery) use ($serviceRequest): void {
                    $subtypeQuery->whereNull('request_subtype_id');
                    if ($serviceRequest->request_subtype_id) {
                        $subtypeQuery->orWhere('request_subtype_id', $serviceRequest->request_subtype_id);
                    }
                });
        });

        return $query->orderBy('id')
            ->lockForUpdate()
            ->firstOrFail();
    }
}
