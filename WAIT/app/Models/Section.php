<?php

namespace App\Models;

use Database\Factories\SectionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Section extends Model
{
    /** @use HasFactory<SectionFactory> */
    use HasFactory;

    protected $fillable = ['name', 'code', 'is_active'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    public function divisions(): BelongsToMany
    {
        return $this->belongsToMany(Division::class, 'section_division');
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'user_sections');
    }
}
