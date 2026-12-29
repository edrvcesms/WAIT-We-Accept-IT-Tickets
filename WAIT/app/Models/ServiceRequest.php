<?php

namespace App\Models;

use Database\Factories\ServiceRequestFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class ServiceRequest extends Model
{
    /** @use HasFactory<ServiceRequestFactory> */
    use HasFactory, SoftDeletes;

    protected $table = 'requests';

    protected $fillable = [
        'job_order_number', 'requester_id', 'request_type_id', 'request_subtype_id', 'division_id', 'section_id',
        'requester_name', 'requester_email',
        'severity_id', 'selected_priority_id', 'effective_priority_id', 'current_status_id', 'description',
        'priority_review_status', 'priority_reviewed_by', 'priority_reviewed_at', 'priority_review_reason',
        'submitted_at', 'response_due_at', 'assigned_at', 'started_at', 'accomplished_at',
    ];

    protected function casts(): array
    {
        return [
            'submitted_at' => 'datetime',
            'response_due_at' => 'datetime',
            'priority_reviewed_at' => 'datetime',
            'assigned_at' => 'datetime',
            'started_at' => 'datetime',
            'accomplished_at' => 'datetime',
        ];
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requester_id');
    }

    public function requestType(): BelongsTo
    {
        return $this->belongsTo(RequestType::class);
    }

    public function subtype(): BelongsTo
    {
        return $this->belongsTo(RequestSubtype::class, 'request_subtype_id');
    }

    public function division(): BelongsTo
    {
        return $this->belongsTo(Division::class);
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class);
    }

    public function status(): BelongsTo
    {
        return $this->belongsTo(RequestStatus::class, 'current_status_id');
    }

    public function severity(): BelongsTo
    {
        return $this->belongsTo(Severity::class);
    }

    public function effectivePriority(): BelongsTo
    {
        return $this->belongsTo(Priority::class, 'effective_priority_id');
    }

    public function selectedPriority(): BelongsTo
    {
        return $this->belongsTo(Priority::class, 'selected_priority_id');
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(RequestAssignment::class, 'request_id');
    }

    public function statusHistories(): HasMany
    {
        return $this->hasMany(RequestStatusHistory::class, 'request_id');
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(RequestAttachment::class, 'request_id');
    }

    public function resolution(): HasOne
    {
        return $this->hasOne(RequestResolution::class, 'request_id');
    }

    public function feedback(): HasOne
    {
        return $this->hasOne(RequestFeedback::class, 'request_id');
    }

    public function followups(): HasMany
    {
        return $this->hasMany(RequestFollowup::class, 'request_id');
    }
}
