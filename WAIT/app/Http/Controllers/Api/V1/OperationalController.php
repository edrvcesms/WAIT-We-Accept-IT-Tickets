<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\ReviewServiceRequestPriorityRequest;
use App\Http\Requests\Api\V1\StoreServiceRequestFollowupRequest;
use App\Http\Requests\Api\V1\SubmitServiceRequestFeedbackRequest;
use App\Http\Resources\Api\V1\ServiceRequestResource;
use App\Models\AppNotification;
use App\Models\AuditLog;
use App\Models\ServiceRequest;
use App\Models\User;
use App\Services\ServiceRequestOperationsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OperationalController extends Controller
{
    public function reviewPriority(
        ReviewServiceRequestPriorityRequest $request,
        ServiceRequest $serviceRequest,
        ServiceRequestOperationsService $operations,
    ): JsonResponse {
        /** @var User $actor */
        $actor = $request->user();
        $updatedRequest = $operations->reviewPriority(
            $serviceRequest,
            $actor,
            $request->validated(),
            $request->ip(),
            $request->userAgent(),
            (string) $request->header('X-Request-ID', ''),
        );

        return response()->json(['data' => ServiceRequestResource::make($updatedRequest)]);
    }

    public function feedback(
        SubmitServiceRequestFeedbackRequest $request,
        ServiceRequest $serviceRequest,
        ServiceRequestOperationsService $operations,
    ): JsonResponse {
        /** @var User $actor */
        $actor = $request->user();
        $feedback = $operations->submitFeedback($serviceRequest, $actor, $request->validated());

        return response()->json(['data' => $feedback], 201);
    }

    public function notifications(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);
        $notifications = AppNotification::query()
            ->where('recipient_id', $request->user()->id)
            ->latest()
            ->paginate($validated['per_page'] ?? 15);

        return response()->json(['data' => $notifications->items(), 'meta' => ['total' => $notifications->total()]]);
    }

    public function realtimeConfig(): JsonResponse
    {
        $connection = config('broadcasting.connections.reverb');
        $options = is_array($connection) ? ($connection['options'] ?? null) : null;

        if (
            config('broadcasting.default') !== 'reverb'
            || ! is_array($options)
            || ! is_string($connection['key'] ?? null)
            || $connection['key'] === ''
            || ! is_string($options['host'] ?? null)
            || $options['host'] === ''
            || ! in_array($options['scheme'] ?? null, ['http', 'https'], true)
        ) {
            return response()->json(['message' => 'Realtime notifications are not configured.'], 503);
        }

        $port = filter_var($options['port'] ?? null, FILTER_VALIDATE_INT);
        if ($port === false || $port < 1 || $port > 65535) {
            return response()->json(['message' => 'Realtime notifications are not configured.'], 503);
        }

        return response()->json([
            'data' => [
                'key' => $connection['key'],
                'host' => $options['host'],
                'port' => $port,
                'scheme' => $options['scheme'],
            ],
        ]);
    }

    public function readNotification(Request $request, AppNotification $notification): JsonResponse
    {
        if ($notification->recipient_id !== $request->user()->id) {
            abort(403);
        }

        $notification->update(['read_at' => now()]);

        return response()->json(['data' => $notification]);
    }

    public function followup(
        StoreServiceRequestFollowupRequest $request,
        ServiceRequest $serviceRequest,
        ServiceRequestOperationsService $operations,
    ): JsonResponse {
        /** @var User $actor */
        $actor = $request->user();
        $followup = $operations->followup($serviceRequest, $actor, $request->validated());

        return response()->json(['data' => $followup], 201);
    }

    public function auditLogs(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);
        $logs = AuditLog::query()->latest('created_at')->paginate($validated['per_page'] ?? 15);

        return response()->json(['data' => $logs->items(), 'meta' => ['total' => $logs->total()]]);
    }
}
