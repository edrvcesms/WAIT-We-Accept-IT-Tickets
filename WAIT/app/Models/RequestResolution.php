<?php

namespace App\Models;

use Database\Factories\RequestResolutionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RequestResolution extends Model
{
    /** @use HasFactory<RequestResolutionFactory> */
    use HasFactory;

    protected $fillable = ['request_id', 'personnel_profile_id', 'resolution_details', 'recommendation', 'completed_at'];

    public function personnelProfile(): BelongsTo
    {
        return $this->belongsTo(PersonnelProfile::class);
    }
}
