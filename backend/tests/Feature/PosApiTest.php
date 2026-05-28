<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class PosApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_login_and_password_is_hashed(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'username' => 'admin',
            'password' => 'admin1234',
        ]);

        $response
            ->assertOk()
            ->assertJsonStructure([
                'token',
                'user' => ['id', 'store_id', 'name', 'username', 'role'],
            ]);

        $this->assertNotSame('admin1234', DB::table('users')->where('username', 'admin')->value('password_hash'));
    }

    public function test_invalid_login_is_rejected(): void
    {
        $this->postJson('/api/auth/login', [
            'username' => 'admin',
            'password' => 'wrong-password',
        ])->assertUnauthorized();
    }

    public function test_legacy_plain_text_password_is_accepted_once_and_rehashed(): void
    {
        $storeId = DB::table('stores')->insertGetId([
            'name' => 'Legacy Store',
            'created_at' => now(),
        ]);
        DB::table('users')->insert([
            'store_id' => $storeId,
            'name' => 'Legacy Admin',
            'username' => 'legacy',
            'password_hash' => 'legacy-pass',
            'role' => 'admin',
            'is_active' => 1,
            'created_at' => now(),
        ]);

        $this->postJson('/api/auth/login', [
            'username' => 'legacy',
            'password' => 'legacy-pass',
        ])->assertOk();

        $this->assertNotSame('legacy-pass', DB::table('users')->where('username', 'legacy')->value('password_hash'));
    }

    public function test_rpc_requires_authentication(): void
    {
        $this->postJson('/api/rpc/stores/getDefaultId')->assertUnauthorized();
    }

    public function test_authenticated_rpc_keeps_existing_response_shape(): void
    {
        $token = $this->loginToken();

        $this->withToken($token)
            ->postJson('/api/rpc/stores/getDefaultId')
            ->assertOk()
            ->assertJsonStructure(['data']);
    }

    public function test_authenticated_rpc_can_create_and_list_categories(): void
    {
        $token = $this->loginToken();
        $storeId = (int) DB::table('stores')->orderBy('id')->value('id');

        $this->withToken($token)
            ->postJson('/api/rpc/categories/insert', [
                'data' => ['store_id' => $storeId, 'name' => 'Beverages'],
            ])
            ->assertOk()
            ->assertJsonStructure(['data']);

        $this->withToken($token)
            ->postJson('/api/rpc/categories/listByStore', ['storeId' => $storeId])
            ->assertOk()
            ->assertJsonFragment(['name' => 'Beverages']);
    }

    private function loginToken(): string
    {
        return (string) $this->postJson('/api/auth/login', [
            'username' => 'admin',
            'password' => 'admin1234',
        ])->json('token');
    }
}
