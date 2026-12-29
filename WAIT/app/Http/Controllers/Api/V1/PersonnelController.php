<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\PersonnelAvailability;
use App\Models\PersonnelExpertise;
use App\Models\PersonnelProfile;
use App\Models\RequestQueue;
use App\Models\RequestSubtype;
use App\Models\ServiceRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class PersonnelController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => PersonnelProfile::query()
                ->with(['user:id,name,email', 'availability', 'expertise.requestType', 'expertise.requestSubtype'])
                ->orderBy('id')
                ->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id', 'unique:personnel_profiles,user_id'],
            'expertise' => ['sometimes', 'array'],
            'expertise.*.request_type_id' => ['required', 'integer', 'exists:request_types,id'],
            'expertise.*.request_subtype_id' => ['nullable', 'integer', 'exists:request_subtypes,id'],
        ]);

        $profile = DB::transaction(function () use ($data): PersonnelProfile {
            $profile = PersonnelProfile::query()->create([
                'user_id' => $data['user_id'],
            ]);

            foreach ($data['expertise'] ?? [] as $expertise) {
                PersonnelExpertise::query()->create([
                    'personnel_profile_id' => $profile->id,
                    'request_type_id' => $expertise['request_type_id'],
                    'request_subtype_id' => $expertise['request_subtype_id'] ?? null,
                ]);
            }

            PersonnelAvailability::query()->create([
                'personnel_profile_id' => $profile->id,
                'status' => 'unavailable',
                'changed_by' => null,
                'changed_at' => now(),
            ]);

            return $profile;
        });

        return response()->json([
            'data' => $profile->load(['user:id,name,email', 'availability', 'expertise.requestType', 'expertise.requestSubtype']),
        ], 201);
    }

    public function storeExpertise(Request $request, PersonnelProfile $personnelProfile): JsonResponse
    {
        $data = $request->validate([
            'request_type_id' => ['required', 'integer', Rule::exists('request_types', 'id')->where('is_active', true)],
            'request_subtype_id' => ['nullable', 'integer', Rule::exists('request_subtypes', 'id')->where('is_active', true)],
        ]);
        $requestTypeId = (int) $data['request_type_id'];
        $requestSubtypeId = isset($data['request_subtype_id']) ? (int) $data['request_subtype_id'] : null;

        if ($requestSubtypeId !== null && ! RequestSubtype::query()
            ->whereKey($requestSubtypeId)
            ->where('request_type_id', $requestTypeId)
            ->where('is_active', true)
            ->exists()) {
            throw ValidationException::withMessages([
                'request_subtype_id' => 'The selected sub-type request must belong to the selected request type.',
            ]);
        }

        $expertise = DB::transaction(function () use ($personnelProfile, $requestTypeId, $requestSubtypeId): PersonnelExpertise {
            $profile = PersonnelProfile::query()->lockForUpdate()->findOrFail($personnelProfile->id);
            abort_if(! $profile->is_active, 409, 'Expertise cannot be added to inactive personnel.');

            $existing = $profile->expertise()->where('request_type_id', $requestTypeId);
            if ($requestSubtypeId === null) {
                $existing->whereNull('request_subtype_id');
            } else {
                $existing->where('request_subtype_id', $requestSubtypeId);
            }

            if ($existing->exists()) {
                throw ValidationException::withMessages([
                    'request_type_id' => 'This expertise is already assigned to the selected personnel.',
                ]);
            }

            return PersonnelExpertise::query()->create([
                'personnel_profile_id' => $profile->id,
                'request_type_id' => $requestTypeId,
                'request_subtype_id' => $requestSubtypeId,
            ])->load(['requestType:id,name', 'requestSubtype:id,name']);
        });

        return response()->json(['data' => $expertise], 201);
    }

    public function destroyExpertise(PersonnelProfile $personnelProfile, PersonnelExpertise $personnelExpertise): Response
    {
        $personnelProfile->expertise()->findOrFail($personnelExpertise->id)->delete();

        return response()->noContent();
    }

    public function updateAvailability(Request $request, PersonnelProfile $personnelProfile): JsonResponse
    {
        $data = $request->validate([
            'status' => ['required', 'in:available,unavailable'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $availability = PersonnelAvailability::query()->updateOrCreate(
            ['personnel_profile_id' => $personnelProfile->id],
            [
                'status' => $data['status'],
                'reason' => $data['reason'] ?? null,
                'changed_by' => $request->user()?->id,
                'changed_at' => now(),
            ],
        );

        return response()->json(['data' => $availability]);
    }

    public function updateOwnAvailability(Request $request): JsonResponse
    {
        $data = $request->validate([
            'status' => ['required', 'in:available,unavailable'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $profile = PersonnelProfile::query()->where('user_id', $request->user()->id)->firstOrFail();
        $availability = PersonnelAvailability::query()->updateOrCreate(
            ['personnel_profile_id' => $profile->id],
            [
                'status' => $data['status'],
                'reason' => $data['reason'] ?? null,
                'changed_by' => $request->user()->id,
                'changed_at' => now(),
            ],
        );

        return response()->json(['data' => $availability]);
    }

    public function availableForRequest(Request $request): JsonResponse
    {
        $data = $request->validate([
            'request_type_id' => ['required', 'integer', 'exists:request_types,id'],
            'request_subtype_id' => ['nullable', 'integer', 'exists:request_subtypes,id'],
        ]);

        $profiles = PersonnelProfile::query()
            ->where('is_active', true)
            ->whereHas('availability', fn ($query) => $query->where('status', 'available'))
            ->whereHas('expertise', function ($query) use ($data): void {
                $query->where('request_type_id', $data['request_type_id']);
                if (! empty($data['request_subtype_id'])) {
                    $query->where(function ($subtypeQuery) use ($data): void {
                        $subtypeQuery->whereNull('request_subtype_id')
                            ->orWhere('request_subtype_id', $data['request_subtype_id']);
                    });
                }
            })
            ->with(['user:id,name,email', 'availability', 'expertise'])
            ->orderBy('id')
            ->get();

        return response()->json(['data' => $profiles]);
    }

    public function assignedRequests(Request $request): JsonResponse
    {
        $profile = PersonnelProfile::query()->where('user_id', $request->user()->id)->first();

        if (! $profile) {
            return response()->json(['data' => []]);
        }

        $requests = ServiceRequest::query()
            ->whereHas('assignments', fn ($query) => $query->where('personnel_profile_id', $profile->id))
            ->with([
                'status:id,code,name,color',
                'requestType:id,name',
                'subtype:id,name',
                'selectedPriority:id,name,code,requires_manager_review,color,score',
                'effectivePriority:id,name,code,requires_manager_review,color,score',
                'statusHistories',
                'attachments',
            ])
            ->latest('submitted_at')
            ->get();

        return response()->json(['data' => $requests]);
    }

    public function ownProfile(Request $request): JsonResponse
    {
        $profile = PersonnelProfile::query()
            ->where('user_id', $request->user()->id)
            ->with('availability')
            ->firstOrFail();

        return response()->json([
            'data' => [
                'id' => $profile->id,
                'status' => $profile->availability?->status ?? 'unavailable',
            ],
        ]);
    }

    public function incomingQueue(Request $request): JsonResponse
    {
        $profile = PersonnelProfile::query()->where('user_id', $request->user()->id)->first();

        if (! $profile) {
            return response()->json(['data' => []]);
        }

        $expertise = $profile->expertise()->get(['request_type_id', 'request_subtype_id']);

        $queue = RequestQueue::query()
            ->matchingPersonnelExpertise($expertise)
            ->leftJoin('priorities as selected_priorities', 'selected_priorities.id', '=', 'queued_requests.selected_priority_id')
            ->where('request_queues.status', 'waiting')
            ->select('request_queues.*')
            ->with([
                'request:selected_priority_id,effective_priority_id,current_status_id,id,job_order_number,request_type_id,request_subtype_id',
                'request.requestType:id,name',
                'request.selectedPriority:id,name,code,requires_manager_review,color,score',
                'request.effectivePriority:id,name,code,requires_manager_review,color,score',
                'request.status:id,code,name,color',
            ])
            ->orderByDesc('selected_priorities.requires_manager_review')
            ->orderBy('request_queues.entered_at')
            ->get();

        return response()->json(['data' => $queue]);
    }
}
