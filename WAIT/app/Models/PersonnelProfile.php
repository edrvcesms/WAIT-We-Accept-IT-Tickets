<?php

namespace App\Models;

use Database\Factories\PersonnelProfileFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class PersonnelProfile extends Model
{
    /** @use HasFactory<PersonnelProfileFactory> */
    use HasFactory;

    protected $fillable = ['user_id', 'is_active', 'current_request_id'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function availability(): HasOne
    {
        return $this->hasOne(PersonnelAvailability::class);
    }

    public function expertise(): HasMany
    {
        return $this->hasMany(PersonnelExpertise::class);
    }
}
