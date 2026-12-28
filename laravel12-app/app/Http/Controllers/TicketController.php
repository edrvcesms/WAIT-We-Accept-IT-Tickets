<?php

namespace App\Http\Controllers;

use App\Models\Ticket;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TicketController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(['pending', 'assigned', 'completed'])],
            'type' => ['nullable', 'string', 'max:50'],
        ]);

        // Only the logged-in user's own tickets
        $tickets = Ticket::where('user_id', $request->user()->id)
            ->when($filters['search'] ?? null, fn ($q, $search) => $q->where(
                fn ($q) => $q->where('job_order_no', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
            ))
            ->when($filters['type'] ?? null, fn ($q, $type) => $q->whereJsonContains('types', $type))
            ->when($filters['status'] ?? null, fn ($q, $status) => match ($status) {
                'pending' => $q->whereNull('assigned_to')->whereNull('accomplished_at'),
                'assigned' => $q->whereNotNull('assigned_to')->whereNull('accomplished_at'),
                'completed' => $q->whereNotNull('accomplished_at'),
            })
            ->latest('id')
            ->paginate(10);

        $tickets->getCollection()->transform(function (Ticket $ticket) {
            $ticket->status = $ticket->accomplished_at ? 'completed'
                : ($ticket->assigned_to ? 'assigned' : 'pending');

            return $ticket;
        });

        return $tickets;
    }

    public function store(Request $request)
    {
        abort_unless($request->user()->role?->name === 'user', 403);

        $data = $request->validate([
            'section' => ['required', 'string', 'max:150'],
            'types' => ['required', 'array', 'size:1'],
            'types.*' => ['distinct', Rule::in(['network', 'software', 'hardware', 'information_system', 'website', 'govmail', 'others'])],
            'other_type' => [Rule::requiredIf(in_array('others', (array) $request->input('types'))), 'nullable', 'string', 'max:150'],
            'description' => ['required', 'string', 'max:2000'],
        ]);

        $ticket = DB::transaction(function () use ($data, $request) {
            $year = now('Asia/Manila')->year;

            DB::table('job_order_counters')->insertOrIgnore(['year' => $year, 'last_number' => 0]);

            // The lock stops two people from getting the same number
            $next = DB::table('job_order_counters')
                ->where('year', $year)->lockForUpdate()->value('last_number') + 1;

            DB::table('job_order_counters')->where('year', $year)->update(['last_number' => $next]);

            return Ticket::create($data + [
                'user_id' => $request->user()->id,
                'job_order_no' => sprintf('%d-%04d', $year, $next),
            ]);
        });

        return response()->json($ticket, 201);
    }
}