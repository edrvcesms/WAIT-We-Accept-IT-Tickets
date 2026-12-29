<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\ServiceRequest;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

class ServiceRequestQueryService
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginateFor(User $viewer, array $filters): LengthAwarePaginator
    {
        $search = trim((string) ($filters['search'] ?? ''));
        $monthStart = now()->startOfMonth();

        return ServiceRequest::query()
            ->with([
                'requester:id,name,email',
                'requestType:id,name',
                'subtype:id,name',
                'status:id,code,name,color',
                'severity:id,name,code',
                'division:id,name',
                'section:id,name',
            ])
            ->when(! $viewer->can('requests.view-all'), fn ($query) => $query->where('requester_id', $viewer->id))
            ->when(isset($filters['division_id']), fn ($query) => $query->where('division_id', $filters['division_id']))
            ->when(isset($filters['section_id']), fn ($query) => $query->where('section_id', $filters['section_id']))
            ->when(isset($filters['request_type_id']), fn ($query) => $query->where('request_type_id', $filters['request_type_id']))
            ->when(isset($filters['severity_id']), fn ($query) => $query->where('severity_id', $filters['severity_id']))
            ->when(($filters['period'] ?? null) === 'daily', fn ($query) => $query
                ->where('submitted_at', '>=', today())
                ->where('submitted_at', '<', tomorrow()))
            ->when(($filters['period'] ?? null) === 'weekly', fn ($query) => $query->where('submitted_at', '>=', now()->subDays(7)))
            ->when(($filters['period'] ?? null) === 'monthly', fn ($query) => $query
                ->where('submitted_at', '>=', $monthStart)
                ->where('submitted_at', '<', $monthStart->copy()->addMonth()))
            ->when($search !== '', function ($query) use ($search): void {
                $term = '%'.$search.'%';
                $query->where(function ($query) use ($term): void {
                    $query->where('job_order_number', 'like', $term)
                        ->orWhere('description', 'like', $term)
                        ->orWhereHas('requestType', fn ($query) => $query->where('name', 'like', $term))
                        ->orWhereHas('subtype', fn ($query) => $query->where('name', 'like', $term));
                });
            })
            ->latest('submitted_at')
            ->paginate($filters['per_page'] ?? 15);
    }

    public function loadDetails(ServiceRequest $serviceRequest): ServiceRequest
    {
        return $serviceRequest->load([
            'requester:id,name,email',
            'requestType',
            'subtype',
            'division:id,name',
            'section:id,name',
            'status',
            'severity',
            'selectedPriority',
            'effectivePriority',
            'assignments' => fn ($query) => $query->orderBy('assigned_at'),
            'assignments.personnelProfile.user:id,name,email',
            'attachments.uploadedBy:id,name',
            'resolution.personnelProfile.user:id,name,email',
            'feedback',
            'followups' => fn ($query) => $query->orderBy('notified_at'),
            'followups.personnelProfile.user:id,name,email',
        ]);
    }
}
