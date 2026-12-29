<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\AssignServiceRequestRequest;
use App\Http\Requests\Api\V1\CompleteServiceRequestRequest;
use App\Http\Requests\Api\V1\IndexServiceRequestsRequest;
use App\Http\Requests\Api\V1\StoreServiceRequestRequest;
use App\Http\Requests\Api\V1\UpdateServiceRequestStatusRequest;
use App\Http\Resources\Api\V1\ServiceRequestResource;
use App\Models\RequestAttachment;
use App\Models\ServiceRequest;
use App\Models\User;
use App\Services\RequestAssignmentService;
use App\Services\ServiceRequestCompletionService;
use App\Services\ServiceRequestQueryService;
use App\Services\ServiceRequestQueueService;
use App\Services\ServiceRequestSubmissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RequestController extends Controller
{
    public function index(
        IndexServiceRequestsRequest $request,
        ServiceRequestQueryService $queries,
    ): JsonResponse {
        $filters = $request->validated();
        /** @var User $viewer */
        $viewer = $request->user();
        $requests = $queries->paginateFor($viewer, $filters);

        return response()->json([
            'data' => ServiceRequestResource::collection($requests->items())->resolve($request),
            'meta' => [
                'current_page' => $requests->currentPage(),
                'last_page' => $requests->lastPage(),
                'per_page' => $requests->perPage(),
                'total' => $requests->total(),
            ],
        ]);
    }

    public function store(
        StoreServiceRequestRequest $request,
        ServiceRequestSubmissionService $submission,
    ): JsonResponse {
        /** @var User $requester */
        $requester = $request->user();
        $serviceRequest = $submission->submit(
            $requester,
            $request->validated(),
            $request->file('attachments', []),
        );

        return response()->json(['data' => ServiceRequestResource::make($serviceRequest)], 201);
    }

    public function show(
        ServiceRequest $serviceRequest,
        ServiceRequestQueryService $queries,
    ): JsonResponse {
        Gate::authorize('view', $serviceRequest);
        $queries->loadDetails($serviceRequest);

        return response()->json(['data' => ServiceRequestResource::make($serviceRequest)]);
    }

    public function downloadAttachment(
        ServiceRequest $serviceRequest,
        RequestAttachment $attachment,
    ): StreamedResponse {
        Gate::authorize('view', $serviceRequest);

        abort_unless((int) $attachment->request_id === (int) $serviceRequest->id, 404);

        $disk = Storage::disk($attachment->disk);
        abort_unless($disk->exists($attachment->storage_path), 404, 'The attachment file could not be found.');

        return $disk->download($attachment->storage_path, $attachment->original_name);
    }

    public function assign(
        AssignServiceRequestRequest $request,
        ServiceRequest $serviceRequest,
        RequestAssignmentService $assignmentService,
    ): JsonResponse {
        /** @var User $actor */
        $actor = $request->user();
        $assignedRequest = $assignmentService->assignById(
            $serviceRequest,
            (int) $request->validated('personnel_profile_id'),
            (int) $actor->id,
        )->load(['status', 'assignments']);

        return response()->json(['data' => ServiceRequestResource::make($assignedRequest)]);
    }

    public function startQueuedRequest(
        ServiceRequest $serviceRequest,
        ServiceRequestQueueService $queueService,
        Request $request,
    ): JsonResponse {
        /** @var User $actor */
        $actor = $request->user();
        $assignedRequest = $queueService->startQueuedRequest($serviceRequest, $actor);

        return response()->json(['data' => ServiceRequestResource::make($assignedRequest)]);
    }

    public function autoAssign(
        ServiceRequest $serviceRequest,
        RequestAssignmentService $assignmentService,
        Request $request,
    ): JsonResponse {
        /** @var User $actor */
        $actor = $request->user();
        $assignedRequest = $assignmentService
            ->autoAssign($serviceRequest, (int) $actor->id)
            ->load(['status', 'assignments']);

        return response()->json(['data' => ServiceRequestResource::make($assignedRequest)]);
    }

    public function complete(
        CompleteServiceRequestRequest $request,
        ServiceRequest $serviceRequest,
        ServiceRequestCompletionService $completion,
    ): JsonResponse {
        Gate::authorize('complete', $serviceRequest);

        /** @var User $actor */
        $actor = $request->user();
        $completedRequest = $completion->complete(
            $serviceRequest,
            $actor,
            $request->validated(),
            $request->file('attachments', []),
        );

        return response()->json(['data' => ServiceRequestResource::make($completedRequest)]);
    }

    public function updateStatus(
        UpdateServiceRequestStatusRequest $request,
        ServiceRequest $serviceRequest,
        ServiceRequestCompletionService $completion,
    ): JsonResponse {
        Gate::authorize('updateStatus', $serviceRequest);

        /** @var User $actor */
        $actor = $request->user();
        $updatedRequest = $completion->updateStatus(
            $serviceRequest,
            $actor,
            $request->validated(),
        );

        return response()->json(['data' => ServiceRequestResource::make($updatedRequest)]);
    }
}
