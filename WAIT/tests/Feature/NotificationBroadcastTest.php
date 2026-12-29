<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Events\NotificationCreated;
use App\Models\AppNotification;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

class NotificationBroadcastTest extends TestCase
{
    use RefreshDatabase;

    public function test_new_notifications_broadcast_only_the_notification_id_to_the_recipient_channel(): void
    {
        Event::fake([NotificationCreated::class]);
        $recipient = User::factory()->create();

        $notification = AppNotification::query()->create([
            'recipient_id' => $recipient->id,
            'type' => 'request.followup',
            'title' => 'Request follow-up',
            'message' => 'A request needs attention.',
            'sent_at' => now(),
        ]);

        Event::assertDispatched(
            NotificationCreated::class,
            fn (NotificationCreated $event): bool => $event->notificationId === $notification->id
                && $event->recipientId === $recipient->id
                && $event->broadcastWith() === ['id' => $notification->id],
        );
    }

    public function test_realtime_configuration_requires_authentication_and_exposes_only_public_connection_values(): void
    {
        config([
            'broadcasting.default' => 'reverb',
            'broadcasting.connections.reverb.key' => 'public-test-key',
            'broadcasting.connections.reverb.options.host' => '127.0.0.1',
            'broadcasting.connections.reverb.options.port' => 8080,
            'broadcasting.connections.reverb.options.scheme' => 'http',
        ]);

        $this->getJson('/api/v1/realtime/config')->assertUnauthorized();

        $this->actingAs(User::factory()->create(), 'sanctum')
            ->getJson('/api/v1/realtime/config')
            ->assertOk()
            ->assertExactJson([
                'data' => [
                    'key' => 'public-test-key',
                    'host' => '127.0.0.1',
                    'port' => 8080,
                    'scheme' => 'http',
                ],
            ]);
    }

    public function test_notification_recipient_can_authorize_their_private_channel(): void
    {
        $this->useReverbForChannelTests();
        $recipient = User::factory()->create();

        $this->actingAs($recipient, 'sanctum')
            ->postJson('/api/broadcasting/auth', [
                'channel_name' => "private-users.{$recipient->id}",
                'socket_id' => '123.456',
            ])
            ->assertOk();
    }

    public function test_other_users_cannot_authorize_a_private_notification_channel(): void
    {
        $this->useReverbForChannelTests();
        $recipient = User::factory()->create();
        $otherUser = User::factory()->create();

        $this->actingAs($otherUser, 'sanctum');

        $this->postJson('/api/broadcasting/auth', [
            'channel_name' => "private-users.{$recipient->id}",
            'socket_id' => '123.456',
        ])
            ->assertForbidden();
    }

    private function useReverbForChannelTests(): void
    {
        config([
            'broadcasting.default' => 'reverb',
            'broadcasting.connections.reverb.key' => 'test-key',
            'broadcasting.connections.reverb.secret' => 'test-secret',
            'broadcasting.connections.reverb.app_id' => 'test-app',
        ]);

        require base_path('routes/channels.php');
    }
}
