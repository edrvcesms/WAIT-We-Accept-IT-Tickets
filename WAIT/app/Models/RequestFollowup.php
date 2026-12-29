<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RequestFollowup extends Model
{
    protected $table = 'request_followups';

    protected $fillable = ['request_id', 'created_by', 'personnel_profile_id', 'message', 'notified_at', 'read_at'];

    protected function casts(): array
    {
        return ['notified_at' => 'datetime', 'read_at' => 'datetime'];
    }

    public function personnelProfile(): BelongsTo
    {
        return $this->belongsTo(PersonnelProfile::class);
    }
}
