<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\LoginRequest;
use App\Services\AuthService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AuthController extends Controller
{
    public function __construct(private readonly AuthService $authService)
    {
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $data = $request->validated();

        if (! DB::table('stores')->exists() || ! DB::table('users')->exists()) {
            app(\Database\Seeders\DatabaseSeeder::class)->run();
        }

        $session = $this->authService->attemptLogin($data['username'], $data['password']);
        if (! $session) {
            return response()->json(['message' => 'Invalid username or password.'], 401);
        }

        return response()->json($session);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $this->authService->userFromRequest($request);
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        return response()->json(['user' => $this->authService->sessionUser($user)]);
    }

    public function logout(Request $request): JsonResponse
    {
        $this->authService->revokeRequestToken($request);

        return response()->json(['ok' => true]);
    }
}
