<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Division;
use App\Models\PersonnelProfile;
use App\Models\Priority;
use App\Models\RequestSubtype;
use App\Models\RequestType;
use App\Models\Section;
use App\Models\Severity;
use App\Models\SystemSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CatalogController extends Controller
{
    public function manage(): JsonResponse
    {
        return response()->json([
            'data' => [
                'divisions' => Division::query()->withCount('sections')->orderBy('name')->get(),
                'sections' => Section::query()->with('divisions')->orderBy('name')->get(),
                'request_types' => RequestType::query()
                    ->with(['subtypes' => fn ($query) => $query->orderBy('name')])
                    ->orderBy('name')
                    ->get(),
                'personnel_profiles' => PersonnelProfile::query()
                    ->with([
                        'user:id,name',
                        'expertise.requestType:id,name',
                        'expertise.requestSubtype:id,name',
                    ])
                    ->orderBy('id')
                    ->get(),
            ],
        ]);
    }

    public function index(): JsonResponse
    {
        $generalSettings = SystemSetting::generalOptions();
        $defaultPriority = isset($generalSettings['default_priority_id'])
            ? Priority::query()->find($generalSettings['default_priority_id'])
            : null;

        return response()->json([
            'data' => [
                'divisions' => Division::query()->where('is_active', true)->orderBy('name')->get(),
                'sections' => Section::query()->with('divisions')->where('is_active', true)->orderBy('name')->get(),
                'request_types' => RequestType::query()->with(['subtypes' => fn ($query) => $query->where('is_active', true)])
                    ->where('is_active', true)
                    ->orderBy('name')
                    ->get(),
                'severities' => Severity::query()->where('is_active', true)->orderBy('sort_order')->get(['id', 'name', 'code']),
                'priorities' => Priority::query()->where('is_active', true)->orderBy('sort_order')->get([
                    'id', 'name', 'code', 'requires_manager_review', 'score', 'color', 'description',
                ]),
                'attachment_settings' => SystemSetting::attachmentOptions(),
                'application_settings' => [
                    'app_name' => $generalSettings['app_name'],
                    'app_description' => $generalSettings['app_description'],
                    'default_request_type_id' => $generalSettings['default_category_id'],
                    'default_severity_id' => $defaultPriority
                        ? Severity::query()->where('code', $defaultPriority->code)->value('id')
                        : null,
                ],
            ],
        ]);
    }

    public function storeDivision(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
        ]);
        $data['code'] = $this->generatedCode($data['name'], 'divisions');

        return response()->json(['data' => Division::query()->create($data)], 201);
    }

    public function storeSection(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'division_ids' => ['sometimes', 'array', 'max:100'],
            'division_ids.*' => ['integer', 'distinct', 'exists:divisions,id'],
        ]);
        $data['code'] = $this->generatedCode($data['name'], 'sections');

        $section = DB::transaction(function () use ($data): Section {
            $section = Section::query()->create([
                'name' => $data['name'],
                'code' => $data['code'],
            ]);
            $section->divisions()->sync($data['division_ids'] ?? []);

            return $section;
        });

        return response()->json(['data' => $section->load('divisions')], 201);
    }

    public function storeRequestType(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
        ]);
        $data['code'] = $this->generatedCode($data['name'], 'request_types');

        return response()->json(['data' => RequestType::query()->create($data)], 201);
    }

    public function storeRequestSubtype(Request $request): JsonResponse
    {
        $data = $request->validate([
            'request_type_id' => ['required', 'integer', 'exists:request_types,id'],
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
        ]);
        $data['code'] = $this->generatedCode($data['name'], 'request_subtypes', null, (int) $data['request_type_id']);

        return response()->json(['data' => RequestSubtype::query()->create($data)], 201);
    }

    public function updateDivision(Request $request, Division $division): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
        if (array_key_exists('name', $data)) {
            $data['code'] = $this->generatedCode($data['name'], 'divisions', $division->id);
        }

        $division->update($data);

        return response()->json(['data' => $division->fresh()->loadCount('sections')]);
    }

    public function updateSection(Request $request, Section $section): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'is_active' => ['sometimes', 'boolean'],
            'division_ids' => ['sometimes', 'array', 'max:100'],
            'division_ids.*' => ['integer', 'distinct', 'exists:divisions,id'],
        ]);
        if (array_key_exists('name', $data)) {
            $data['code'] = $this->generatedCode($data['name'], 'sections', $section->id);
        }

        $section = DB::transaction(function () use ($data, $section): Section {
            $section->update(collect($data)->only(['name', 'code', 'is_active'])->all());
            if (array_key_exists('division_ids', $data)) {
                $section->divisions()->sync($data['division_ids']);
            }

            return $section->load('divisions');
        });

        return response()->json(['data' => $section]);
    }

    public function updateRequestType(Request $request, RequestType $requestType): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'description' => ['sometimes', 'nullable', 'string'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
        if (array_key_exists('name', $data)) {
            $data['code'] = $this->generatedCode($data['name'], 'request_types', $requestType->id);
        }

        $requestType->update($data);

        return response()->json(['data' => $requestType->fresh()->load('subtypes')]);
    }

    public function updateRequestSubtype(Request $request, RequestSubtype $requestSubtype): JsonResponse
    {
        $data = $request->validate([
            'request_type_id' => ['sometimes', 'required', 'integer', 'exists:request_types,id'],
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'description' => ['sometimes', 'nullable', 'string'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
        if (array_key_exists('name', $data) || array_key_exists('request_type_id', $data)) {
            $typeId = (int) ($data['request_type_id'] ?? $requestSubtype->request_type_id);
            $name = $data['name'] ?? $requestSubtype->name;
            $data['code'] = $this->generatedCode($name, 'request_subtypes', $requestSubtype->id, $typeId);
        }

        $requestSubtype->update($data);

        return response()->json(['data' => $requestSubtype->fresh()->load('requestType')]);
    }

    public function destroyDivision(Division $division): Response
    {
        $division->update(['is_active' => false]);

        return response()->noContent();
    }

    public function destroySection(Section $section): Response
    {
        $section->update(['is_active' => false]);

        return response()->noContent();
    }

    public function destroyRequestType(RequestType $requestType): Response
    {
        abort_if(
            (int) (SystemSetting::generalOptions()['default_category_id'] ?? 0) === $requestType->id,
            422,
            'Choose another default request type before deactivating this one.',
        );
        $requestType->update(['is_active' => false]);

        return response()->noContent();
    }

    public function destroyRequestSubtype(RequestSubtype $requestSubtype): Response
    {
        $requestSubtype->update(['is_active' => false]);

        return response()->noContent();
    }

    private function generatedCode(string $name, string $table, ?int $ignoreId = null, ?int $requestTypeId = null): string
    {
        $code = trim(Str::substr(Str::slug($name), 0, 50), '-');
        if ($code === '') {
            throw ValidationException::withMessages(['name' => 'Enter a name that contains letters or numbers.']);
        }

        $query = DB::table($table)->where('code', $code);
        if ($ignoreId !== null) {
            $query->where('id', '!=', $ignoreId);
        }
        if ($requestTypeId !== null) {
            $query->where('request_type_id', $requestTypeId);
        }
        if ($query->exists()) {
            throw ValidationException::withMessages(['name' => 'This name generates a code that is already in use.']);
        }

        return $code;
    }
}
