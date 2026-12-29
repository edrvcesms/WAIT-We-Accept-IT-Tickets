<?php

namespace App\Models;

use Database\Factories\RequestStatusFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class RequestStatus extends Model
{
    /** @use HasFactory<RequestStatusFactory> */
    use HasFactory;

    protected $fillable = ['code', 'name', 'color', 'is_terminal', 'sort_order'];

    protected function casts(): array
    {
        return ['is_terminal' => 'boolean'];
    }

    public function requests(): HasMany
    {
        return $this->hasMany(ServiceRequest::class, 'current_status_id');
    }
}
