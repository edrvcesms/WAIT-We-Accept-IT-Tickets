<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ConfigurationController extends Controller
{
    private const TYPES = [
        'categories' => ['ticket_categories', 'category_id', 'default_category_id'],
        'priorities' => ['ticket_priorities', 'priority_id', 'default_priority_id'],
        'statuses' => ['ticket_statuses', 'status_id', 'default_status_id'],
    ];

    public function index(Request $request, string $type)
    {
        [$table, $column] = self::TYPES[$type];
        $query = DB::table($table)
            ->select("$table.*")
            ->selectSub(DB::table('tickets')->selectRaw('count(*)')->whereColumn($column, "$table.id"), 'tickets_count')
            ->when($request->string('search')->toString(), fn ($q, $s) => $q->where('name', 'like', "%{$s}%"))
            ->orderBy('id');

        return $request->boolean('all') ? ['data' => $query->get()] : $query->paginate(10);
    }

    public function store(Request $request, string $type)
    {
        DB::table(self::TYPES[$type][0])->insert($this->rules($request, $type) + ['created_at' => now(), 'updated_at' => now()]);

        return response()->noContent(201);
    }

    public function update(Request $request, string $type, int $id)
    {
        [$table, , $default] = self::TYPES[$type];
        $row = DB::table($table)->find($id);
        abort_unless($row, 404);
        $data = $this->rules($request, $type, $id);
        abort_if(! $data['is_active'] && $this->setting($default) === $id, 422, 'This is a default in General settings. Change the default first.');
        abort_if(($row->is_system ?? false) && (! $data['is_active'] || $data['name'] !== $row->name || $data['type'] !== $row->type), 422, 'You can only change the color and description of a system status.');
        DB::table($table)->where('id', $id)->update($data + ['updated_at' => now()]);

        return response()->noContent();
    }

    public function destroy(string $type, int $id)
    {
        [$table, $column, $default] = self::TYPES[$type];
        $row = DB::table($table)->find($id);
        abort_unless($row, 404);
        abort_if($row->is_system ?? false, 422, 'System statuses cannot be deleted.');
        abort_if(DB::table('tickets')->where($column, $id)->exists(), 422, 'Tickets use this record. Deactivate it instead.');
        abort_if($this->setting($default) === $id, 422, 'This is a default in General settings.');
        DB::table($table)->delete($id);

        return response()->noContent();
    }

    public function settings(string $group)
    {
        return ['data' => collect($this->definitions($group))->map(fn ($d, $key) => $this->setting($key) ?? $d[0])];
    }

    public function saveSettings(Request $request, string $group)
    {
        $data = $request->validate(array_map(fn ($d) => $d[1], $this->definitions($group)));
        DB::transaction(function () use ($data) {
            foreach ($data as $key => $value) {
                DB::table('system_settings')->updateOrInsert(['key' => $key], ['value' => json_encode($value)]);
            }
        });

        return response()->noContent();
    }

    private function setting(string $key): mixed
    {
        return json_decode(DB::table('system_settings')->where('key', $key)->value('value') ?? 'null');
    }

    private function rules(Request $request, string $type, ?int $id = null): array
    {
        $rules = [
            'name' => ['required', 'string', 'max:80', Rule::unique(self::TYPES[$type][0])->ignore($id)],
            'description' => ['nullable', 'string', 'max:255'],
            'is_active' => ['required', 'boolean'],
        ];
        if ($type === 'priorities') $rules['score'] = ['required', 'numeric', 'decimal:0,2', 'between:0,1'];
        if ($type !== 'categories') $rules['color'] = ['required', 'hex_color', 'max:7'];
        if ($type === 'statuses') $rules['type'] = ['required', Rule::in(['open', 'active', 'waiting', 'completed', 'cancelled'])];

        return $request->validate($rules);
    }

    // key => [default, validation rules]
    private function definitions(string $group): array
    {
        if ($group === 'notifications') {
            $keys = ['email_enabled', 'email_created', 'email_assigned', 'email_status', 'email_escalated', 'email_resolved', 'app_enabled', 'app_assigned', 'app_status', 'app_escalated'];

            return array_fill_keys($keys, [false, ['required', 'boolean']]);
        }

        $active = fn (string $t) => ['nullable', 'integer', Rule::exists($t, 'id')->where('is_active', true)];

        return [
            'app_name' => ['DOST-FPRDI Ticketing', ['required', 'string', 'max:100']],
            'app_description' => ['', ['nullable', 'string', 'max:255']],
            'default_category_id' => [null, $active('ticket_categories')],
            'default_priority_id' => [null, $active('ticket_priorities')],
            'default_status_id' => [null, $active('ticket_statuses')],
            'max_attachment_mb' => [5, ['required', 'integer', 'between:1,50']],
            'allowed_file_types' => ['pdf,jpg,png', ['required', 'string', 'regex:/^(pdf|jpg|jpeg|png|docx|xlsx|txt)(,(pdf|jpg|jpeg|png|docx|xlsx|txt))*$/']],
            'response_hours' => [24, ['required', 'integer', 'between:1,720']],
            'closed_from' => [null, ['nullable', 'date_format:H:i', 'required_with:closed_to']],
            'closed_to' => [null, ['nullable', 'date_format:H:i', 'required_with:closed_from', 'different:closed_from']],
        ];
    }
}