<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\ServiceRequest;
use App\Models\User;

class ServiceRequestPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can('requests.view-own') || $user->can('requests.view-all');
    }

    public function view(User $user, ServiceRequest $serviceRequest): bool
    {
        if ($user->can('requests.view-all')) {
            return true;
        }

        if ($serviceRequest->requester_id === $user->id) {
            return true;
        }

        $personnel = $user->personnelProfile()->first();

        return $personnel !== null
            && $serviceRequest->assignments()->where('personnel_profile_id', $personnel->id)->exists();
    }

    public function update(User $user, ServiceRequest $serviceRequest): bool
    {
        return $user->can('requests.manage') || $user->can('requests.assign');
    }

    public function complete(User $user, ServiceRequest $serviceRequest): bool
    {
        return $user->can('requests.complete') && $this->isAssignedPersonnel($user, $serviceRequest);
    }

    public function updateStatus(User $user, ServiceRequest $serviceRequest): bool
    {
        return $user->can('requests.update-assigned') && $this->isAssignedPersonnel($user, $serviceRequest);
    }

    private function isAssignedPersonnel(User $user, ServiceRequest $serviceRequest): bool
    {
        return $serviceRequest->assignments()
            ->where('is_current', true)
            ->whereHas('personnelProfile', fn ($query) => $query->where('user_id', $user->id))
            ->exists();
    }
}
