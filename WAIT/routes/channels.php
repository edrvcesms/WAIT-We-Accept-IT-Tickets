<?php

use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('users.{userId}', function (User $user, int|string $userId): bool {
    return (int) $user->getKey() === (int) $userId;
});
