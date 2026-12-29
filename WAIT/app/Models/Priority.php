<?php

namespace App\Models;

use Database\Factories\PriorityFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Priority extends Model
{
    /** @use HasFactory<PriorityFactory> */
    use HasFactory;

    protected $fillable = ['name', 'code', 'description', 'score', 'color', 'requires_manager_review', 'sort_order', 'is_active'];

    protected function casts(): array
    {
        return ['requires_manager_review' => 'boolean', 'is_active' => 'boolean', 'score' => 'decimal:2'];
    }

    public function requests(): HasMany
    {
        return $this->hasMany(ServiceRequest::class, 'selected_priority_id');
    }
}
