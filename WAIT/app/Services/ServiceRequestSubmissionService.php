<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\JobNumberSequence;
use App\Models\Priority;
use App\Models\RequestAttachment;
use App\Models\RequestQueue;
use App\Models\RequestStatus;
use App\Models\RequestStatusHistory;
use App\Models\ServiceRequest;
use App\Models\Severity;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ServiceRequestSubmissionService
{
    public function __construct(
        private readonly AppNotificationService $notificationService,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     * @param  array<int, UploadedFile>  $attachments
     */
    public function submit(User $requester, array $data, array $attachments = []): ServiceRequest
    {
        $this->ensureSubmissionWindowIsOpen();

        $priority = $this->resolvePriority($data);
        $severity = Severity::query()->where('code', $priority->code)->firstOrFail();
        $pending = RequestStatus::query()->where('code', 'pending')->firstOrFail();
        $generalSettings = SystemSetting::generalOptions();

        $serviceRequest = DB::transaction(function () use ($requester, $data, $attachments, $priority, $severity, $pending, $generalSettings): ServiceRequest {
            $jobNumber = $this->nextJobNumber();
            $serviceRequest = ServiceRequest::query()->create([
                'job_order_number' => $jobNumber,
                'requester_id' => $requester->id,
                'request_type_id' => $data['request_type_id'],
                'request_subtype_id' => $data['request_subtype_id'] ?? null,
                'division_id' => $data['division_id'],
                'section_id' => $data['section_id'],
                'severity_id' => $severity->id,
                'requester_name' => $data['requester_name'] ?? $requester->name,
                'requester_email' => $data['requester_email'] ?? $requester->email,
                'selected_priority_id' => $priority->id,
                'effective_priority_id' => $priority->requires_manager_review ? null : $priority->id,
                'current_status_id' => $pending->id,
                'description' => $data['description'],
                'priority_review_status' => $priority->requires_manager_review ? 'pending' : 'not_required',
                'submitted_at' => now(),
                'response_due_at' => now()->addHours((int) $generalSettings['response_hours']),
            ]);

            RequestStatusHistory::query()->create([
                'request_id' => $serviceRequest->id,
                'to_status_id' => $pending->id,
                'actor_id' => $requester->id,
                'occurred_at' => now(),
            ]);

            foreach ($attachments as $file) {
                $path = $file->store('request-attachments/'.$serviceRequest->id, 'local');
                RequestAttachment::query()->create([
                    'request_id' => $serviceRequest->id,
                    'uploaded_by' => $requester->id,
                    'original_name' => $file->getClientOriginalName(),
                    'disk' => 'local',
                    'storage_path' => $path,
                    'mime_type' => $file->getMimeType() ?? 'application/octet-stream',
                    'size' => $file->getSize(),
                    'category' => 'supporting',
                ]);
            }

            $queuePosition = $priority->requires_manager_review
                ? $this->prependWaitingQueue()
                : RequestQueue::query()->where('status', 'waiting')->count() + 1;

            RequestQueue::query()->updateOrCreate(
                ['request_id' => $serviceRequest->id],
                [
                    'status' => 'waiting',
                    'queue_position' => $queuePosition,
                    'reason' => 'Awaiting personnel action',
                    'entered_at' => now(),
                ],
            );

            return $serviceRequest;
        });

        if ($priority->requires_manager_review) {
            $this->notificationService->send(
                User::role('Manager')->pluck('id'),
                'escalated',
                'request.escalated',
                'Priority review required',
                "Request {$serviceRequest->job_order_number} needs priority review.",
                ServiceRequest::class,
                (int) $serviceRequest->id,
            );
        }

        return $serviceRequest->load(['status', 'requestType', 'subtype', 'selectedPriority', 'severity', 'attachments']);
    }

    private function ensureSubmissionWindowIsOpen(): void
    {
        $settings = SystemSetting::generalOptions();
        $closedFrom = $settings['closed_from'];
        $closedTo = $settings['closed_to'];

        if ($closedFrom === null || $closedTo === null) {
            return;
        }

        $currentTime = now()->format('H:i');
        $isClosed = $closedFrom < $closedTo
            ? $currentTime >= $closedFrom && $currentTime < $closedTo
            : $currentTime >= $closedFrom || $currentTime < $closedTo;

        abort_if($isClosed, 403, 'Request submissions are currently closed. Please try again during operating hours.');
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function resolvePriority(array $data): Priority
    {
        if (isset($data['severity_id'])) {
            $severity = Severity::query()->findOrFail($data['severity_id']);

            return Priority::query()
                ->where('code', $severity->code)
                ->where('is_active', true)
                ->firstOrFail();
        }

        $priority = Priority::query()->findOrFail($data['priority_id']);

        if (! Severity::query()->where('code', $priority->code)->exists()) {
            throw ValidationException::withMessages([
                'priority_id' => 'The selected priority has no matching severity.',
            ]);
        }

        return $priority;
    }

    private function nextJobNumber(): string
    {
        $periodDate = now()->toDateString();
        $sequence = JobNumberSequence::query()
            ->where('period_date', $periodDate)
            ->lockForUpdate()
            ->first();

        if (! $sequence) {
            $sequence = JobNumberSequence::query()->create(['period_date' => $periodDate, 'last_number' => 0]);
            $sequence = JobNumberSequence::query()->whereKey($sequence->id)->lockForUpdate()->firstOrFail();
        }

        $sequence->increment('last_number');

        return 'JON-'.now()->format('d-Y').'-'.str_pad((string) $sequence->last_number, 2, '0', STR_PAD_LEFT);
    }

    private function prependWaitingQueue(): int
    {
        RequestQueue::query()
            ->where('status', 'waiting')
            ->whereNotNull('queue_position')
            ->increment('queue_position');

        return 1;
    }
}
