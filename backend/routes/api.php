<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\PosController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => ['ok' => true]);

Route::post('/auth/login', [AuthController::class, 'login']);
Route::post('/auth/logout', [AuthController::class, 'logout']);
Route::get('/auth/me', [AuthController::class, 'me']);

Route::post('/rpc/{domain}/{action}', [PosController::class, 'handle']);

