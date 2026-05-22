<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'username' => ['required', 'string'],
            'password' => ['required', 'string'],
        ]);

        if (! DB::table('stores')->exists() || ! DB::table('users')->exists()) {
            app(\Database\Seeders\DatabaseSeeder::class)->run();
        }

        $user = DB::table('users')
            ->where('is_active', 1)
            ->whereRaw('LOWER(username) = LOWER(?)', [trim($data['username'])])
            ->where('password_hash', $data['password'])
            ->orderBy('id')
            ->first();

        if (! $user) {
            return response()->json(['message' => 'Invalid username or password.'], 401);
        }

        $token = Str::random(80);
        DB::table('api_tokens')->insert([
            'user_id' => $user->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
        ]);

        return response()->json([
            'token' => $token,
            'user' => $this->sessionUser($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $this->userFromRequest($request);
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        return response()->json(['user' => $this->sessionUser($user)]);
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $this->bearerToken($request);
        if ($token) {
            DB::table('api_tokens')->where('token_hash', hash('sha256', $token))->delete();
        }

        return response()->json(['ok' => true]);
    }

    private function userFromRequest(Request $request): ?object
    {
        $token = $this->bearerToken($request);
        if (! $token) {
            return null;
        }

        $row = DB::table('api_tokens')
            ->join('users', 'users.id', '=', 'api_tokens.user_id')
            ->where('api_tokens.token_hash', hash('sha256', $token))
            ->where('users.is_active', 1)
            ->select('users.*')
            ->first();

        if ($row) {
            DB::table('api_tokens')
                ->where('token_hash', hash('sha256', $token))
                ->update(['last_used_at' => now()]);
        }

        return $row;
    }

    private function bearerToken(Request $request): ?string
    {
        $header = $request->header('Authorization', '');
        if (preg_match('/Bearer\s+(.+)/i', $header, $matches)) {
            return trim($matches[1]);
        }

        return null;
    }

    private function sessionUser(object $user): array
    {
        return [
            'id' => (int) $user->id,
            'store_id' => (int) $user->store_id,
            'name' => $user->name,
            'username' => $user->username,
            'role' => $user->role,
        ];
    }
}
