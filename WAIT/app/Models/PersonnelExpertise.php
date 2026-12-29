<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PersonnelExpertise extends Model
{
    protected $table = 'personnel_expertise';

    protected $fillable = ['personnel_profile_id', 'request_type_id', 'request_subtype_id'];

    public function personnelProfile(): BelongsTo
    {
        return $this->belongsTo(PersonnelProfile::class);
    }

    public function requestType(): BelongsTo
    {
        return $this->belongsTo(RequestType::class);
    }

    public function requestSubtype(): BelongsTo
    {
        return $this->belongsTo(RequestSubtype::class);
    }
}
