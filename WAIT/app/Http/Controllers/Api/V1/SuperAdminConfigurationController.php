<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Priority;
use App\Models\RequestStatus;
use App\Models\RequestType;
use App\Models\ServiceRequest;
use App\Models\Severity;
use App\Models\SystemSetting;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class SuperAdminConfigurationController extends Controller
{
    private const FILE_TYPES = ['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx', 'xls', 'xlsx', 'txt'];

    private const NOTIFICATION_DEFAULTS = [
        'email_enabled' => false,
        'email_created' => false,
        'email_assigned' => false,
        'email_status' => false,
        'email_escalated' => false,
        'email_resolved' => false,
        'app_enabled' => true,
        'app_assigned' => true,
        'app_status' => true,
        'app_escalated' => true,
    ];

    public function settings(string $group): JsonResponse
    {
        abort_unless(in_array($group, ['general', 'notifications'], true), 404);

        if ($group === 'notifications') {
            return response()->json(['data' => SystemSetting::notificationOptions()]);
        }

        return response()->json([
            'data' => SystemSetting::generalOptions(),
            'options' => [
                'categories' => RequestType::query()->where('is_active', true)->orderBy('name')->get(['id', 'name']),
                'statuses' => RequestStatus::query()->where('code', 'pending')->get(['id', 'name']),
            ],
        ]);
    }

    public function saveSettings(Request $request, string $group): JsonResponse
    {
        abort_unless(in_array($group, ['general', 'notifications'], true), 404);

        $data = $group === 'general'
            ? $this->validateGeneralSettings($request)
            : $this->validateNotificationSettings($request);

        DB::transaction(function () use ($data, $group): void {
            SystemSetting::query()->updateOrCreate(['key' => $group], ['value' => $data]);

            if ($group === 'general') {
                SystemSetting::query()->updateOrCreate(
                    ['key' => 'attachments'],
                    ['value' => [
                        'max_file_size_mb' => $data['max_attachment_mb'],
                        'max_files_per_request' => $data['max_files_per_request'],
                        'allowed_file_types' => SystemSetting::attachmentOptions()['allowed_file_types'],
                    ]],
                );
            }
        });

        return response()->json(['data' => $group === 'general'
            ? SystemSetting::generalOptions()
            : SystemSetting::notificationOptions()]);
    }

    public function records(Request $request, string $kind): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['sometimes', 'nullable', 'string', 'max:100'],
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);
        $search = trim((string) ($filters['search'] ?? ''));
        $query = $this->recordsQuery($kind, $search);
        $records = $query->paginate($filters['per_page'] ?? 10);
        $rows = collect($records->items())->map(function (Model $record) use ($kind): array {
            $row = $record->toArray();
            if ($kind === 'statuses') {
                $row['type'] = match ($record->code) {
                    'pending' => 'open',
                    'in_progress' => 'active',
                    'accomplished' => 'completed',
                    default => 'waiting',
                };
                $row['is_active'] = true;
                $row['is_system'] = true;
            }

            return $row;
        });

        return response()->json([
            'data' => $rows,
            'current_page' => $records->currentPage(),
            'last_page' => $records->lastPage(),
            'total' => $records->total(),
        ]);
    }

    public function storeRecord(Request $request, string $kind): JsonResponse
    {
        abort_unless(in_array($kind, ['categories', 'priorities'], true), 422, 'WAIT workflow statuses are fixed and cannot be created.');

        $data = $kind === 'categories'
            ? $this->validateCategory($request)
            : $this->validatePriority($request);

        $record = $kind === 'categories'
            ? $this->createCategory($data)
            : $this->createPriority($data);

        return response()->json(['data' => $record], 201);
    }

    public function updateRecord(Request $request, string $kind, int $id): JsonResponse
    {
        abort_unless(in_array($kind, ['categories', 'priorities', 'statuses'], true), 404);

        $record = match ($kind) {
            'categories' => $this->updateCategory($request, $id),
            'priorities' => $this->updatePriority($request, $id),
            'statuses' => $this->updateStatus($request, $id),
        };

        return response()->json(['data' => $record]);
    }

    public function destroyRecord(string $kind, int $id): JsonResponse
    {
        if ($kind === 'categories') {
            $category = RequestType::query()->findOrFail($id);
            abort_if(
                (int) (SystemSetting::generalOptions()['default_category_id'] ?? 0) === $category->id,
                422,
                'Choose another default request type before deactivating this one.',
            );
            $category->update(['is_active' => false]);

            return response()->json(['message' => 'Request type deactivated.']);
        }

        if ($kind === 'priorities') {
            $priority = Priority::query()->findOrFail($id);
            abort_if(
                (int) (SystemSetting::generalOptions()['default_priority_id'] ?? 0) === $priority->id,
                422,
                'Choose another default priority before deleting this one.',
            );
            abort_if(
                $priority->requests()->exists()
                    || ServiceRequest::query()->where('effective_priority_id', $priority->id)->exists(),
                409,
                'Requests use this priority. Deactivate it instead.',
            );

            DB::transaction(function () use ($priority): void {
                Severity::query()->where('code', $priority->code)->delete();
                $priority->delete();
            });

            return response()->json(['message' => 'Priority deleted.']);
        }

        abort_unless($kind === 'statuses', 404);
        abort(422, 'WAIT workflow statuses cannot be deleted.');
    }

    /**
     * @return Builder<RequestType>|Builder<Priority>|Builder<RequestStatus>
     */
    private function recordsQuery(string $kind, string $search): Builder
    {
        $query = match ($kind) {
            'categories' => RequestType::query()->withCount(['requests as tickets_count']),
            'priorities' => Priority::query()->withCount(['requests as tickets_count']),
            'statuses' => RequestStatus::query()->withCount(['requests as tickets_count']),
            default => abort(404),
        };

        return $query
            ->when($search !== '', fn (Builder $builder) => $builder->where('name', 'like', '%'.$search.'%'))
            ->when($kind === 'statuses', fn (Builder $builder) => $builder->whereIn('code', [
                'pending',
                'in_progress',
                'accomplished',
            ]))
            ->orderBy('sort_order')
            ->orderBy('name');
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function createCategory(array $data): RequestType
    {
        return RequestType::query()->create([
            'name' => $data['name'],
            'code' => $this->uniqueCode($data['name'], 'request_types'),
            'description' => $data['description'] ?? null,
            'is_active' => true,
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function createPriority(array $data): Priority
    {
        $code = $this->uniqueCode($data['name'], 'priorities');
        if (Severity::query()->where('code', $code)->exists()) {
            throw ValidationException::withMessages(['name' => 'This name generates a code already used by a severity.']);
        }

        return DB::transaction(function () use ($data, $code): Priority {
            Severity::query()->create([
                'name' => $data['name'],
                'code' => $code,
                'sort_order' => $this->scoreOrder($data['score']),
                'is_active' => true,
            ]);

            return Priority::query()->create($this->priorityAttributes($data, $code));
        });
    }

    private function updateCategory(Request $request, int $id): RequestType
    {
        $category = RequestType::query()->findOrFail($id);
        $data = $this->validateCategory($request, $category->id);
        $code = array_key_exists('name', $data)
            ? $this->uniqueCode($data['name'], 'request_types', $category->id)
            : $category->code;
        abort_if(
            ! ($data['is_active'] ?? $category->is_active)
                && (int) (SystemSetting::generalOptions()['default_category_id'] ?? 0) === $category->id,
            422,
            'Choose another default request type before deactivating this one.',
        );

        $category->update($data + ['code' => $code]);

        return $category->fresh()->loadCount(['requests as tickets_count']);
    }

    private function updatePriority(Request $request, int $id): Priority
    {
        $priority = Priority::query()->findOrFail($id);
        $data = $this->validatePriority($request, $priority->id);
        $code = array_key_exists('name', $data)
            ? $this->uniqueCode($data['name'], 'priorities', $priority->id)
            : $priority->code;

        abort_if(
            ! ($data['is_active'] ?? $priority->is_active)
                && (int) (SystemSetting::generalOptions()['default_priority_id'] ?? 0) === $priority->id,
            422,
            'Choose another default priority before deactivating this one.',
        );
        if ($code !== $priority->code && Severity::query()->where('code', $code)->exists()) {
            throw ValidationException::withMessages(['name' => 'This name generates a code already used by a severity.']);
        }

        return DB::transaction(function () use ($data, $priority, $code): Priority {
            $severity = Severity::query()->firstOrNew(['code' => $priority->code]);
            $severity->fill([
                'name' => $data['name'] ?? $priority->name,
                'code' => $code,
                'sort_order' => $this->scoreOrder($data['score'] ?? (float) $priority->score),
                'is_active' => $data['is_active'] ?? $priority->is_active,
            ]);
            $severity->save();
            $priority->update($this->priorityAttributes($data + [
                'name' => $priority->name,
                'score' => (float) $priority->score,
                'color' => $priority->color,
                'description' => $priority->description,
                'is_active' => $priority->is_active,
                'requires_manager_review' => $priority->requires_manager_review,
            ], $code));

            return $priority->fresh()->loadCount(['requests as tickets_count']);
        });
    }

    private function updateStatus(Request $request, int $id): RequestStatus
    {
        $status = RequestStatus::query()->findOrFail($id);
        $data = $request->validate([
            'color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
        ]);
        $status->update($data);

        return $status->fresh()->loadCount(['requests as tickets_count']);
    }

    /**
     * @return array<string, mixed>
     */
    private function validateGeneralSettings(Request $request): array
    {
        $data = $request->validate([
            'app_name' => ['required', 'string', 'max:100'],
            'app_description' => ['nullable', 'string', 'max:255'],
            'default_category_id' => ['nullable', 'integer', Rule::exists('request_types', 'id')->where('is_active', true)],
            'default_priority_id' => ['nullable', 'integer', Rule::exists('priorities', 'id')->where('is_active', true)],
            'default_status_id' => [
                'required',
                'integer',
                Rule::exists('request_statuses', 'id')->where('code', 'pending'),
            ],
            'max_attachment_mb' => ['required', 'integer', 'between:1,50'],
            'max_files_per_request' => ['required', 'integer', 'between:1,10'],
            'allowed_file_types' => [
                'required',
                'string',
                'max:100',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    $types = array_map('trim', explode(',', strtolower((string) $value)));
                    if ($types === [] || count($types) !== count(array_unique($types)) || array_diff($types, self::FILE_TYPES) !== []) {
                        $fail('Choose unique supported file types, separated by commas.');
                    }
                },
            ],
            'response_hours' => ['required', 'integer', 'between:1,720'],
            'closed_from' => ['nullable', 'date_format:H:i', 'required_with:closed_to'],
            'closed_to' => ['nullable', 'date_format:H:i', 'required_with:closed_from', 'different:closed_from'],
        ]);

        $data['app_description'] = $data['app_description'] ?? '';
        $data['allowed_file_types'] = implode(',', array_map('trim', explode(',', strtolower($data['allowed_file_types']))));

        return $data;
    }

    /**
     * @return array<string, bool>
     */
    private function validateNotificationSettings(Request $request): array
    {
        return $request->validate(array_fill_keys(
            array_keys(self::NOTIFICATION_DEFAULTS),
            ['required', 'boolean'],
        ));
    }

    /**
     * @return array<string, mixed>
     */
    private function validateCategory(Request $request, ?int $id = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function validatePriority(Request $request, ?int $id = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'description' => ['nullable', 'string', 'max:255'],
            'score' => ['required', 'numeric', 'decimal:0,2', 'between:0,1'],
            'color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'requires_manager_review' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function priorityAttributes(array $data, string $code): array
    {
        $score = (float) $data['score'];

        return [
            'name' => $data['name'],
            'code' => $code,
            'description' => $data['description'] ?? null,
            'score' => $score,
            'color' => $data['color'],
            'requires_manager_review' => $data['requires_manager_review'] ?? false,
            'sort_order' => $this->scoreOrder($score),
            'is_active' => $data['is_active'] ?? true,
        ];
    }

    private function scoreOrder(float $score): int
    {
        return (int) round($score * 100);
    }

    private function uniqueCode(string $name, string $table, ?int $ignoreId = null): string
    {
        $code = trim(Str::substr(Str::slug($name), 0, 60), '-');
        if ($code === '') {
            throw ValidationException::withMessages(['name' => 'Enter a name that contains letters or numbers.']);
        }

        $query = DB::table($table)->where('code', $code);
        if ($ignoreId !== null) {
            $query->where('id', '!=', $ignoreId);
        }
        if ($query->exists()) {
            throw ValidationException::withMessages(['name' => 'This name generates a code that is already in use.']);
        }

        return $code;
    }
}
