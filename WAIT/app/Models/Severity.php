<?php

namespace App\Models;

use Database\Factories\SeverityFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Severity extends Model
{
    /** @use HasFactory<SeverityFactory> */
    use HasFactory;

    protected $fillable = ['name', 'code', 'sort_order', 'is_active'];
}
