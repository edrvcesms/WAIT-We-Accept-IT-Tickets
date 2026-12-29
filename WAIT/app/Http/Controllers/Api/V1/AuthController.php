<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\LoginRequest;
use App\Models\PersonnelAvailability;
use App\Models\PersonnelProfile;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function login(LoginRequest $request): JsonResponse
    {
        $email = Str::lower((string) $request->validated('email'));
        $key = 'login:'.sha1($email.'|'.$request->ip());

        if (RateLimiter::tooManyAttempts($key, 5)) {
            $seconds = RateLimiter::availableIn($key);

            return response()->json([
                'message' => 'Too many login attempts.',
                'code' => 'too_many_attempts',
            ], 429, [
                'Retry-After' => (string) $seconds,
            ]);
        }

        $user = User::query()->where('email', $email)->first();

        if (! $user || ! Hash::check((string) $request->validated('password'), $user->password)) {
            RateLimiter::hit($key, 60);

            return response()->json([
                'message' => 'The provided credentials are incorrect.',
                'code' => 'invalid_credentials',
                'errors' => [
                    'email' => ['The provided credentials are incorrect.'],
                ],
            ], 422);
        }

        if (! $user->is_active) {
            return response()->json([
                'message' => 'This account is inactive. Contact an administrator.',
                'code' => 'account_inactive',
            ], 403);
        }

        RateLimiter::clear($key);

        if ($user->hasRole('Personnel')) {
            $profile = PersonnelProfile::query()->where('user_id', $user->id)->first();
            if ($profile) {
                PersonnelAvailability::query()->updateOrCreate(
                    ['personnel_profile_id' => $profile->id],
                    [
                        'status' => 'available',
                        'reason' => 'Automatically available after login',
                        'changed_by' => $user->id,
                        'changed_at' => now(),
                    ],
                );
            }
        }

        $token = $user->createToken('api')->plainTextToken;

        return response()->json([
            'data' => [
                'token' => $token,
                'token_type' => 'Bearer',
                'user' => $this->identity($user),
            ],
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        return response()->json([
            'data' => $this->identity($user),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json([
            'data' => [
                'logged_out' => true,
            ],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function identity(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'roles' => $user->getRoleNames()->values(),
            'permissions' => $user->getAllPermissions()->pluck('name')->values(),
        ];
    }
}
