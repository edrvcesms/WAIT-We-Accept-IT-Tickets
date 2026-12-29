<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\ServiceRequest;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReportController extends Controller
{
    public function requests(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
            'request_type_id' => ['nullable', 'integer', 'exists:request_types,id'],
            'section_id' => ['nullable', 'integer', 'exists:sections,id'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $query = ServiceRequest::query()
            ->with(['status:id,code,name', 'requestType:id,name', 'severity:id,name'])
            ->when(isset($validated['from']), fn (Builder $query) => $query
                ->where('submitted_at', '>=', Carbon::parse($validated['from'])->startOfDay()))
            ->when(isset($validated['to']), fn (Builder $query) => $query
                ->where('submitted_at', '<', Carbon::parse($validated['to'])->addDay()->startOfDay()))
            ->when(isset($validated['request_type_id']), fn ($q) => $q->where('request_type_id', $validated['request_type_id']))
            ->when(isset($validated['section_id']), fn ($q) => $q->where('section_id', $validated['section_id']));

        $requests = (clone $query)->latest('submitted_at')->paginate($validated['per_page'] ?? 15);

        return response()->json([
            'data' => $requests->items(),
            'meta' => [
                'total' => $requests->total(),
                'current_page' => $requests->currentPage(),
                'last_page' => $requests->lastPage(),
                'per_page' => $requests->perPage(),
                'filters' => $validated,
            ],
        ]);
    }

    public function performance(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
        ]);

        $query = ServiceRequest::query()
            ->whereNotNull('accomplished_at')
            ->when(isset($validated['from']), fn (Builder $query) => $query
                ->where('submitted_at', '>=', Carbon::parse($validated['from'])->startOfDay()))
            ->when(isset($validated['to']), fn (Builder $query) => $query
                ->where('submitted_at', '<', Carbon::parse($validated['to'])->addDay()->startOfDay()));

        $completedCount = 0;
        $totalResolutionHours = 0.0;

        foreach ((clone $query)->select(['submitted_at', 'accomplished_at'])->cursor() as $completedRequest) {
            if ($completedRequest->submitted_at === null || $completedRequest->accomplished_at === null) {
                continue;
            }

            $completedCount++;
            $totalResolutionHours += $completedRequest->submitted_at->diffInRealMinutes($completedRequest->accomplished_at) / 60;
        }

        $averageResolutionHours = $completedCount === 0
            ? null
            : round($totalResolutionHours / $completedCount, 2);

        return response()->json([
            'data' => [
                'accomplished_count' => $completedCount,
                'average_resolution_hours' => $averageResolutionHours,
            ],
        ]);
    }
}
