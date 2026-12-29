<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Collection;

class RequestQueue extends Model
{
    protected $fillable = ['request_id', 'status', 'queue_position', 'reason', 'entered_at', 'processed_at'];

    protected function casts(): array
    {
        return ['entered_at' => 'datetime', 'processed_at' => 'datetime'];
    }

    public function scopeMatchingPersonnelExpertise(Builder $query, Collection $expertise): Builder
    {
        $query
            ->join('requests as queued_requests', 'queued_requests.id', '=', 'request_queues.request_id')
            ->whereNull('queued_requests.deleted_at');

        if ($expertise->isEmpty()) {
            return $query->whereRaw('1 = 0');
        }

        return $query
            ->where(function (Builder $query) use ($expertise): void {
                foreach ($expertise as $item) {
                    $query->orWhere(function (Builder $expertiseQuery) use ($item): void {
                        $expertiseQuery->where('queued_requests.request_type_id', $item->request_type_id);

                        if ($item->request_subtype_id !== null) {
                            $expertiseQuery->where('queued_requests.request_subtype_id', $item->request_subtype_id);
                        }
                    });
                }
            });
    }

    public function request(): BelongsTo
    {
        return $this->belongsTo(ServiceRequest::class, 'request_id');
    }
}
