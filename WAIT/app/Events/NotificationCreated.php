<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Contracts\Broadcasting\ShouldRescue;

final class NotificationCreated implements ShouldBroadcastNow, ShouldRescue
{
    use InteractsWithSockets;

    public function __construct(
        public readonly int $notificationId,
        public readonly int $recipientId,
    ) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel("users.{$this->recipientId}")];
    }

    public function broadcastAs(): string
    {
        return 'notification.created';
    }

    public function broadcastWith(): array
    {
        return ['id' => $this->notificationId];
    }
}
