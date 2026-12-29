<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CatalogController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\OperationalController;
use App\Http\Controllers\Api\V1\PersonnelController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\RequestController;
use App\Http\Controllers\Api\V1\SuperAdminAccessController;
use App\Http\Controllers\Api\V1\SuperAdminAccountController;
use App\Http\Controllers\Api\V1\SuperAdminBackupController;
use App\Http\Controllers\Api\V1\SuperAdminConfigurationController;
use App\Http\Controllers\Api\V1\SuperAdminSettingsController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('/catalog', [CatalogController::class, 'index']);
    Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:10,1');

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);

        Route::post('/divisions', [CatalogController::class, 'storeDivision'])->middleware('permission:configuration.manage');
        Route::post('/sections', [CatalogController::class, 'storeSection'])->middleware('permission:configuration.manage');
        Route::post('/request-types', [CatalogController::class, 'storeRequestType'])->middleware('permission:configuration.manage');
        Route::post('/request-subtypes', [CatalogController::class, 'storeRequestSubtype'])->middleware('permission:configuration.manage');
        Route::get('/configuration/catalogs', [CatalogController::class, 'manage'])->middleware('permission:configuration.manage');
        Route::patch('/divisions/{division}', [CatalogController::class, 'updateDivision'])->middleware('permission:configuration.manage');
        Route::delete('/divisions/{division}', [CatalogController::class, 'destroyDivision'])->middleware('permission:configuration.manage');
        Route::patch('/sections/{section}', [CatalogController::class, 'updateSection'])->middleware('permission:configuration.manage');
        Route::delete('/sections/{section}', [CatalogController::class, 'destroySection'])->middleware('permission:configuration.manage');
        Route::patch('/request-types/{requestType}', [CatalogController::class, 'updateRequestType'])->middleware('permission:configuration.manage');
        Route::delete('/request-types/{requestType}', [CatalogController::class, 'destroyRequestType'])->middleware('permission:configuration.manage');
        Route::patch('/request-subtypes/{requestSubtype}', [CatalogController::class, 'updateRequestSubtype'])->middleware('permission:configuration.manage');
        Route::delete('/request-subtypes/{requestSubtype}', [CatalogController::class, 'destroyRequestSubtype'])->middleware('permission:configuration.manage');

        Route::get('/personnel', [PersonnelController::class, 'index'])->middleware('permission:users.manage');
        Route::post('/personnel', [PersonnelController::class, 'store'])->middleware('permission:users.manage');
        Route::post('/personnel/{personnelProfile}/expertise', [PersonnelController::class, 'storeExpertise'])->middleware('permission:configuration.manage');
        Route::delete('/personnel/{personnelProfile}/expertise/{personnelExpertise}', [PersonnelController::class, 'destroyExpertise'])->middleware('permission:configuration.manage');
        Route::patch('/personnel/me/availability', [PersonnelController::class, 'updateOwnAvailability']);
        Route::get('/personnel/me', [PersonnelController::class, 'ownProfile']);
        Route::patch('/personnel/{personnelProfile}/availability', [PersonnelController::class, 'updateAvailability'])->middleware('permission:users.manage');
        Route::get('/personnel/available-for-request', [PersonnelController::class, 'availableForRequest'])->middleware('permission:requests.assign');
        Route::get('/personnel/me/requests', [PersonnelController::class, 'assignedRequests']);
        Route::get('/personnel/me/queue', [PersonnelController::class, 'incomingQueue']);

        Route::get('/requests', [RequestController::class, 'index'])->middleware('permission:requests.view-own|requests.view-all');
        Route::post('/requests', [RequestController::class, 'store'])->middleware('permission:requests.submit');
        Route::get('/requests/{serviceRequest}', [RequestController::class, 'show']);
        Route::get('/requests/{serviceRequest}/attachments/{attachment}', [RequestController::class, 'downloadAttachment'])
            ->name('requests.attachments.download');
        Route::post('/requests/{serviceRequest}/assign', [RequestController::class, 'assign'])->middleware('permission:requests.assign');
        Route::post('/requests/{serviceRequest}/start-queued', [RequestController::class, 'startQueuedRequest'])->middleware('permission:requests.update-assigned');
        Route::post('/requests/{serviceRequest}/complete', [RequestController::class, 'complete'])->middleware('permission:requests.complete');
        Route::post('/requests/{serviceRequest}/status', [RequestController::class, 'updateStatus'])->middleware('permission:requests.update-assigned');
        Route::post('/requests/{serviceRequest}/auto-assign', [RequestController::class, 'autoAssign'])->middleware('permission:requests.assign');

        Route::post('/requests/{serviceRequest}/priority-review', [OperationalController::class, 'reviewPriority'])->middleware('permission:requests.priority-review');
        Route::post('/requests/{serviceRequest}/feedback', [OperationalController::class, 'feedback'])->middleware('permission:requests.submit');
        Route::post('/requests/{serviceRequest}/followups', [OperationalController::class, 'followup']);

        Route::get('/notifications', [OperationalController::class, 'notifications']);
        Route::patch('/notifications/{notification}', [OperationalController::class, 'readNotification']);
        Route::get('/realtime/config', [OperationalController::class, 'realtimeConfig']);
        Route::get('/audit-logs', [OperationalController::class, 'auditLogs'])->middleware('permission:audit-logs.view');
        Route::get('/dashboard/summary', [DashboardController::class, 'summary'])->middleware('permission:dashboards.view');
        Route::get('/dashboard/workload', [DashboardController::class, 'workload'])->middleware('permission:dashboards.view');
        Route::get('/dashboard/queue', [DashboardController::class, 'queue'])->middleware('permission:dashboards.view');
        Route::get('/reports/requests', [ReportController::class, 'requests'])->middleware('permission:reports.view');
        Route::get('/reports/performance', [ReportController::class, 'performance'])->middleware('permission:reports.view');

        Route::prefix('admin')->middleware('role:Super Admin')->group(function (): void {
            Route::get('/users', [SuperAdminAccountController::class, 'index']);
            Route::post('/users', [SuperAdminAccountController::class, 'store']);
            Route::put('/users/{user}', [SuperAdminAccountController::class, 'update']);
            Route::patch('/users/{user}/status', [SuperAdminAccountController::class, 'updateStatus']);
            Route::post('/users/{user}/reset-password', [SuperAdminAccountController::class, 'resetPassword']);

            Route::get('/access', [SuperAdminAccessController::class, 'index']);
            Route::post('/roles', [SuperAdminAccessController::class, 'storeRole']);
            Route::put('/roles/{role}', [SuperAdminAccessController::class, 'updateRole']);
            Route::delete('/roles/{role}', [SuperAdminAccessController::class, 'destroyRole']);
            Route::post('/permissions', [SuperAdminAccessController::class, 'storePermission']);
            Route::put('/permissions/{permission}', [SuperAdminAccessController::class, 'updatePermission']);
            Route::delete('/permissions/{permission}', [SuperAdminAccessController::class, 'destroyPermission']);

            Route::get('/settings', [SuperAdminSettingsController::class, 'show']);
            Route::put('/settings/attachments', [SuperAdminSettingsController::class, 'updateAttachments']);

            Route::get('/configuration/{group}', [SuperAdminConfigurationController::class, 'settings']);
            Route::put('/configuration/{group}', [SuperAdminConfigurationController::class, 'saveSettings']);
            Route::get('/configuration-records/{kind}', [SuperAdminConfigurationController::class, 'records']);
            Route::post('/configuration-records/{kind}', [SuperAdminConfigurationController::class, 'storeRecord']);
            Route::put('/configuration-records/{kind}/{id}', [SuperAdminConfigurationController::class, 'updateRecord']);
            Route::delete('/configuration-records/{kind}/{id}', [SuperAdminConfigurationController::class, 'destroyRecord']);

            Route::get('/backups', [SuperAdminBackupController::class, 'index']);
            Route::post('/backups', [SuperAdminBackupController::class, 'create']);
            Route::get('/backups/{filename}', [SuperAdminBackupController::class, 'download']);
            Route::delete('/backups/{filename}', [SuperAdminBackupController::class, 'destroy']);
            Route::put('/backups/schedule', [SuperAdminBackupController::class, 'updateSchedule']);
        });
    });
});
