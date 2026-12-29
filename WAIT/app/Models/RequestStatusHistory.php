<?php

namespace App\Models;

use Database\Factories\RequestStatusHistoryFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class RequestStatusHistory extends Model
{
    /** @use HasFactory<RequestStatusHistoryFactory> */
    use HasFactory;

    protected $fillable = ['request_id', 'from_status_id', 'to_status_id', 'actor_id', 'reason', 'occurred_at'];
}
