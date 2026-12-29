<?php

namespace App\Models;

use Database\Factories\RequestAssignmentFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RequestAssignment extends Model
{
    /** @use HasFactory<RequestAssignmentFactory> */
    use HasFactory;

    protected $fillable = ['request_id', 'personnel_profile_id', 'assigned_by', 'assigned_at', 'started_at', 'ended_at', 'reassignment_reason', 'is_current'];

    public function personnelProfile(): BelongsTo
    {
        return $this->belongsTo(PersonnelProfile::class);
    }

    public function request(): BelongsTo
    {
        return $this->belongsTo(ServiceRequest::class, 'request_id');
    }
}
