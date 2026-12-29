<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\PersonnelProfile;
use App\Models\RequestQueue;
use App\Models\RequestStatus;
use App\Models\ServiceRequest;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function summary(): JsonResponse
    {
        $statuses = RequestStatus::query()->pluck('id', 'code');
        $requestCounts = ServiceRequest::query()
            ->selectRaw('COUNT(*) as total')
            ->selectRaw('COALESCE(SUM(CASE WHEN current_status_id = ? THEN 1 ELSE 0 END), 0) as pending', [$statuses['pending'] ?? 0])
            ->selectRaw('COALESCE(SUM(CASE WHEN current_status_id = ? THEN 1 ELSE 0 END), 0) as in_progress', [$statuses['in_progress'] ?? 0])
            ->selectRaw('COALESCE(SUM(CASE WHEN current_status_id = ? THEN 1 ELSE 0 END), 0) as accomplished', [$statuses['accomplished'] ?? 0])
            ->first();

        return response()->json([
            'data' => [
                'requests' => [
                    'pending' => (int) $requestCounts->pending,
                    'in_progress' => (int) $requestCounts->in_progress,
                    'accomplished' => (int) $requestCounts->accomplished,
                    'total' => (int) $requestCounts->total,
                ],
                'priority_reviews_pending' => ServiceRequest::query()->where('priority_review_status', 'pending')->count(),
                'waiting_queue' => RequestQueue::query()->where('status', 'waiting')->count(),
                'personnel' => [
                    'active' => PersonnelProfile::query()->where('is_active', true)->count(),
                    'available' => PersonnelProfile::query()->whereHas('availability', fn ($query) => $query->where('status', 'available'))->count(),
                    'assigned' => PersonnelProfile::query()->whereNotNull('current_request_id')->count(),
                ],
            ],
        ]);
    }

    public function workload(): JsonResponse
    {
        $personnel = PersonnelProfile::query()
            ->select(['id', 'user_id', 'current_request_id'])
            ->with(['user:id,name', 'availability:personnel_profile_id,status'])
            ->withCount(['expertise'])
            ->orderBy('id')
            ->get()
            ->map(fn (PersonnelProfile $profile): array => [
                'id' => $profile->id,
                'name' => $profile->user?->name,
                'is_available' => $profile->availability?->status === 'available',
                'current_request_id' => $profile->current_request_id,
                'expertise_count' => $profile->expertise_count,
            ]);

        return response()->json(['data' => $personnel]);
    }

    public function queue(): JsonResponse
    {
        $priorityReview = ServiceRequest::query()
            ->withTrashed()
            ->select('priorities.requires_manager_review')
            ->join('priorities', 'priorities.id', '=', 'requests.selected_priority_id')
            ->whereColumn('requests.id', 'request_queues.request_id');

        $queue = RequestQueue::query()
            ->where('status', 'waiting')
            ->with([
                'request:id,job_order_number,request_type_id,request_subtype_id,selected_priority_id,effective_priority_id',
                'request.selectedPriority:id,name,code,requires_manager_review,color,score',
                'request.effectivePriority:id,name,code,requires_manager_review,color,score',
                'request.status:id,code,name,color',
            ])
            ->orderByDesc($priorityReview)
            ->orderBy('request_queues.entered_at')
            ->get();

        return response()->json(['data' => $queue]);
    }
}
