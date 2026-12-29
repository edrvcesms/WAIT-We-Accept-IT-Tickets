<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RequestFeedback extends Model
{
    protected $table = 'request_feedback';

    protected $fillable = ['request_id', 'requester_id', 'rating', 'comment', 'submitted_at'];

    protected function casts(): array
    {
        return ['submitted_at' => 'datetime'];
    }
}
