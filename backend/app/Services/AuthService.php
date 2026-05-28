<?php

namespace App\Services;

use App\Models\ApiToken;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AuthService
{
    public function attemptLogin(string $username, string $password): ?array
    {
        $user = User::query()
            ->where('is_active', true)
            ->whereRaw('LOWER(username) = LOWER(?)', [trim($username)])
            ->orderBy('id')
            ->first();

        if (! $user || ! $this->verifyPassword($user, $password)) {
            return null;
        }

        $token = Str::random(80);
        ApiToken::query()->create([
            'user_id' => $user->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
        ]);

        return ['token' => $token, 'user' => $this->sessionUser($user)];
    }

    public function userFromRequest(Request $request): ?User
    {
        $token = $this->bearerToken($request);
        if (! $token) {
            return null;
        }

        $apiToken = ApiToken::query()
            ->where('token_hash', hash('sha256', $token))
            ->first();

        if (! $apiToken) {
            return null;
        }

        $user = User::query()
            ->whereKey($apiToken->user_id)
            ->where('is_active', true)
            ->first();

        if ($user) {
            $apiToken->forceFill(['last_used_at' => now()])->save();
        }

        return $user;
    }

    public function revokeRequestToken(Request $request): void
    {
        $token = $this->bearerToken($request);
        if ($token) {
            ApiToken::query()->where('token_hash', hash('sha256', $token))->delete();
        }
    }

    public function sessionUser(object $user): array
    {
        return [
            'id' => (int) $user->id,
            'store_id' => (int) $user->store_id,
            'name' => $user->name,
            'username' => $user->username,
            'role' => $user->role,
        ];
    }

    public function verifyPassword(User $user, string $password): bool
    {
        $stored = (string) $user->password_hash;
        try {
            $valid = Hash::check($password, $stored);
        } catch (\RuntimeException) {
            $valid = false;
        }

        // Transitional compatibility for users created before password hashing.
        if (! $valid && hash_equals($stored, $password)) {
            $valid = true;
        }

        if ($valid && (Hash::needsRehash($stored) || hash_equals($stored, $password))) {
            $user->forceFill(['password_hash' => Hash::make($password)])->save();
        }

        return $valid;
    }

    public function hashPassword(string $password): string
    {
        return Hash::make($password);
    }

    private function bearerToken(Request $request): ?string
    {
        $header = $request->header('Authorization', '');
        if (preg_match('/Bearer\s+(.+)/i', $header, $matches)) {
            return trim($matches[1]);
        }

        return null;
    }
}
