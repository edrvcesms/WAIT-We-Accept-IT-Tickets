<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Ticket extends Model
{
    protected $fillable = ['job_order_no', 'user_id', 'section', 'types', 'other_type', 'description'];

    protected $casts = ['types' => 'array'];
}