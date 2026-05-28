<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $storeId = DB::table('stores')->orderBy('id')->value('id');

        if (! $storeId) {
            $storeId = DB::table('stores')->insertGetId([
                'name' => 'Main Store',
                'vat_rate' => 0,
                'created_at' => now(),
            ]);
        }

        DB::table('users')->updateOrInsert(
            ['store_id' => $storeId, 'username' => 'admin'],
            [
                'name' => 'Administrator',
                'email' => null,
                'password_hash' => Hash::make('admin1234'),
                'role' => 'admin',
                'is_active' => 1,
                'updated_at' => now(),
                'created_at' => now(),
            ],
        );

        DB::table('sequences')->updateOrInsert(
            ['store_id' => $storeId],
            ['next_receipt_no' => 1, 'updated_at' => now()],
        );
    }
}
