<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\Admin\RoleAccessController;
use App\Http\Controllers\Admin\ConfigurationController;
use App\Http\Controllers\Admin\BackupController;
use App\Http\Controllers\TicketController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::middleware('auth:sanctum')->group(function () {

    Route::get('/user', function (Request $request) {
        $user = $request->user();

        return [...$user->only('id', 'name', 'email'), 'role' => $user->getRoleNames()->first()];
    });

    Route::middleware('role:user')->group(function () {
        Route::get('/tickets', [TicketController::class, 'index']);
        Route::post('/tickets', [TicketController::class, 'store']);
    });

    Route::middleware('role:superadmin')->prefix('admin')->group(function () {

        Route::prefix('users')->controller(AccountController::class)->group(function () {
            Route::get('/', 'index');
            Route::post('/', 'store');
            Route::put('/{user}', 'update');
            Route::patch('/{user}/status', 'status');
            Route::post('/{user}/reset-password', 'resetPassword');
        });

        Route::controller(RoleAccessController::class)->group(function () {
            Route::get('/roles', 'roles');
            Route::post('/roles', 'storeRole');
            Route::get('/roles/{id}', 'showRole');
            Route::put('/roles/{id}', 'updateRole');
            Route::delete('/roles/{id}', 'destroyRole');
            Route::get('/roles/{id}/permissions', 'rolePermissions');
            Route::put('/roles/{id}/permissions', 'syncRolePermissions');
            Route::get('/permissions', 'permissions');
            Route::post('/permissions', 'storePermission');
            Route::put('/permissions/{id}', 'updatePermission');
            Route::delete('/permissions/{id}', 'destroyPermission');
        });

        Route::prefix('configuration')->controller(ConfigurationController::class)->group(function () {
            Route::get('/{group}', 'settings')->whereIn('group', ['notifications', 'general']);
            Route::put('/{group}', 'saveSettings')->whereIn('group', ['notifications', 'general']);

            Route::whereIn('type', ['categories', 'priorities', 'statuses'])->group(function () {
                Route::get('/{type}', 'index');
                Route::post('/{type}', 'store');
                Route::put('/{type}/{id}', 'update');
                Route::delete('/{type}/{id}', 'destroy');
            });
        });

        Route::prefix('backups')->controller(BackupController::class)->group(function () {
    Route::get('/', 'index');
    Route::post('/', 'store');
    Route::put('/schedule', 'schedule');
    Route::get('/{file}', 'download');
    Route::delete('/{file}', 'destroy');
});
    });
});