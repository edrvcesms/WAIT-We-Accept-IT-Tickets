<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class JobNumberSequence extends Model
{
    protected $fillable = ['period_date', 'last_number'];
}
