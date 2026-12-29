<?php

namespace App\Models;

use Database\Factories\RequestSubtypeFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RequestSubtype extends Model
{
    /** @use HasFactory<RequestSubtypeFactory> */
    use HasFactory;

    protected $fillable = ['request_type_id', 'name', 'code', 'description', 'is_active'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    public function requestType(): BelongsTo
    {
        return $this->belongsTo(RequestType::class);
    }
}
