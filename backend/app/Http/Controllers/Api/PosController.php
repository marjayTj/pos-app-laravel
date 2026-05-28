<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AuthService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class PosController extends Controller
{
    public function __construct(private readonly AuthService $authService)
    {
    }

    public function handle(Request $request, string $domain, string $action): JsonResponse
    {
        if (! $this->authService->userFromRequest($request)) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $payload = $request->all();
        $method = $domain.ucfirst($action);

        if (! method_exists($this, $method)) {
            return response()->json(['message' => "Unknown POS action {$domain}/{$action}."], 404);
        }

        try {
            return response()->json(['data' => $this->{$method}($payload)]);
        } catch (\Throwable $error) {
            report($error);
            return response()->json(['message' => $error->getMessage()], 422);
        }
    }

    private function rows(string $sql, array $params = []): array
    {
        return array_map(fn ($row) => (array) $row, DB::select($sql, $params));
    }

    private function row(string $sql, array $params = []): ?array
    {
        $rows = $this->rows($sql, $params);
        return $rows[0] ?? null;
    }

    private function insert(string $table, array $values): int
    {
        return (int) DB::table($table)->insertGetId($values);
    }

    private function hashPasswordValue(string $password): string
    {
        return Hash::make($password);
    }

    private function userPasswordIsValid(object $user, string $password): bool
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
            DB::table('users')->where('id', (int) $user->id)->update([
                'password_hash' => $this->hashPasswordValue($password),
                'updated_at' => now(),
            ]);
        }

        return $valid;
    }

    private function defaultStoreId(): int
    {
        if (! DB::table('stores')->exists() || ! DB::table('users')->exists()) {
            app(\Database\Seeders\DatabaseSeeder::class)->run();
        }
        return (int) DB::table('stores')->orderBy('id')->value('id');
    }

    private function nextReceiptNo(int $storeId): string
    {
        DB::table('sequences')->insertOrIgnore([
            'store_id' => $storeId,
            'next_receipt_no' => 1,
            'updated_at' => now(),
        ]);

        $row = DB::table('sequences')->where('store_id', $storeId)->lockForUpdate()->first();
        if (! $row) {
            DB::table('sequences')->insert([
                'store_id' => $storeId,
                'next_receipt_no' => 2,
                'updated_at' => now(),
            ]);
            return str_pad('1', 8, '0', STR_PAD_LEFT);
        }

        $current = max(1, (int) ($row->next_receipt_no ?? 1));
        DB::table('sequences')->where('store_id', $storeId)->update([
            'next_receipt_no' => $current + 1,
            'updated_at' => now(),
        ]);

        return str_pad((string) $current, 8, '0', STR_PAD_LEFT);
    }

    private function stockAdd(int $itemId, float $qty, ?int $storeId = null): void
    {
        $query = DB::table('items')->where('id', $itemId);
        if ($storeId !== null) {
            $query->where('store_id', $storeId);
        }
        if ($query->increment('stock_qty', $qty, ['updated_at' => now()]) === 0) {
            throw new \RuntimeException('Item not found for store');
        }
    }

    private function stockDeduct(int $itemId, float $qty, ?int $storeId = null): void
    {
        $query = DB::table('items')->where('id', $itemId)->where('stock_qty', '>=', $qty);
        if ($storeId !== null) {
            $query->where('store_id', $storeId);
        }
        if ($query->decrement('stock_qty', $qty, ['updated_at' => now()]) === 0) {
            throw new \RuntimeException('Insufficient stock or item not found for store');
        }
    }

    private function storesCreate(array $p): int
    {
        return $this->insert('stores', [
            'name' => $p['name'],
            'address' => $p['address'] ?? null,
            'tin' => $p['tin'] ?? null,
            'phone' => $p['phone'] ?? null,
            'vat_rate' => $p['vat_rate'] ?? 0,
            'created_at' => now(),
        ]);
    }

    private function storesList(): array
    {
        return $this->rows('SELECT * FROM stores ORDER BY id DESC');
    }

    private function storesGetById(array $p): ?array
    {
        return $this->row('SELECT * FROM stores WHERE id = ? LIMIT 1', [(int) $p['id']]);
    }

    private function storesGetDefaultId(): int
    {
        return $this->defaultStoreId();
    }

    private function storesUpdate(array $p): bool
    {
        DB::table('stores')->where('id', (int) $p['id'])->update([
            'name' => $p['patch']['name'] ?? DB::raw('name'),
            'address' => $p['patch']['address'] ?? DB::raw('address'),
            'tin' => $p['patch']['tin'] ?? DB::raw('tin'),
            'phone' => $p['patch']['phone'] ?? DB::raw('phone'),
            'vat_rate' => $p['patch']['vat_rate'] ?? DB::raw('vat_rate'),
            'updated_at' => now(),
        ]);
        return true;
    }

    private function storesRemove(array $p): bool
    {
        DB::table('stores')->where('id', (int) $p['id'])->delete();
        return true;
    }

    private function usersEnsureDefaultAdmin(array $p): int
    {
        if (! DB::table('users')->where('store_id', (int) $p['storeId'])->where('username', 'admin')->exists()) {
            app(\Database\Seeders\DatabaseSeeder::class)->run();
        }
        return (int) DB::table('users')
            ->where('store_id', (int) $p['storeId'])
            ->where('username', 'admin')
            ->value('id');
    }

    private function usersFindActiveByCredentials(array $p): ?array
    {
        $user = DB::table('users')
            ->where('is_active', 1)
            ->whereRaw('LOWER(username) = LOWER(?)', [trim($p['username'])])
            ->orderBy('id')
            ->first();

        if (! $user || ! $this->userPasswordIsValid($user, (string) $p['password'])) {
            return null;
        }

        return [
            'id' => (int) $user->id,
            'store_id' => (int) $user->store_id,
            'name' => $user->name,
            'username' => $user->username,
            'role' => $user->role,
            'is_active' => (int) $user->is_active,
        ];
    }

    private function usersVerifyPassword(array $p): bool
    {
        $user = DB::table('users')
            ->where('id', (int) $p['userId'])
            ->where('is_active', 1)
            ->first();

        return $user ? $this->userPasswordIsValid($user, (string) $p['password']) : false;
    }

    private function usersVerifyAdministratorPassword(array $p): bool
    {
        $users = DB::table('users')
            ->where('store_id', (int) $p['storeId'])
            ->where('is_active', 1)
            ->whereIn('role', ['admin', 'owner'])
            ->get();

        foreach ($users as $user) {
            if ($this->userPasswordIsValid($user, (string) $p['password'])) {
                return true;
            }
        }

        return false;
    }

    private function usersGetDefaultCashierId(array $p): int
    {
        $storeId = (int) $p['storeId'];
        $id = DB::table('users')
            ->where('store_id', $storeId)
            ->where('is_active', 1)
            ->where('role', 'cashier')
            ->orderBy('id')
            ->value('id');
        if ($id) {
            return (int) $id;
        }
        return $this->insert('users', [
            'store_id' => $storeId,
            'name' => 'Default Cashier',
            'username' => "cashier_{$storeId}",
            'email' => null,
            'password_hash' => $this->hashPasswordValue('local_dev_password_hash'),
            'role' => 'cashier',
            'is_active' => 1,
            'created_at' => now(),
        ]);
    }

    private function usersListByStore(array $p): array
    {
        return $this->rows(
            'SELECT id, store_id, name, username, email, role, is_active, created_at, updated_at FROM users WHERE store_id = ? ORDER BY id DESC',
            [(int) $p['storeId']]
        );
    }

    private function usersCreate(array $p): int
    {
        $d = $p['payload'];
        return $this->insert('users', [
            'store_id' => (int) $d['store_id'],
            'name' => $d['name'],
            'username' => $d['username'],
            'email' => $d['email'] ?? null,
            'password_hash' => $this->hashPasswordValue($d['password_hash'] ?? 'local_dev_password_hash'),
            'role' => $d['role'] ?? 'cashier',
            'is_active' => $d['is_active'] ?? 1,
            'created_at' => now(),
        ]);
    }

    private function usersUpdate(array $p): bool
    {
        $patch = $p['patch'];
        $values = ['updated_at' => now()];
        foreach (['name', 'username', 'email', 'password_hash', 'role', 'is_active'] as $key) {
            if (array_key_exists($key, $patch)) {
                $values[$key] = $key === 'password_hash'
                    ? $this->hashPasswordValue((string) $patch[$key])
                    : $patch[$key];
            }
        }
        $query = DB::table('users')->where('id', (int) $p['userId']);
        if (isset($p['storeId'])) {
            $query->where('store_id', (int) $p['storeId']);
        }
        $query->update($values);
        return true;
    }

    private function usersSetActive(array $p): bool
    {
        return $this->usersUpdate([
            'userId' => $p['userId'],
            'storeId' => $p['storeId'] ?? null,
            'patch' => ['is_active' => $p['isActive']],
        ]);
    }

    private function usersRemove(array $p): bool
    {
        $query = DB::table('users')->where('id', (int) $p['userId']);
        if (isset($p['storeId'])) {
            $query->where('store_id', (int) $p['storeId']);
        }
        $query->delete();
        return true;
    }

    private function categoriesListByStore(array $p): array
    {
        return $this->rows('SELECT id, name FROM categories WHERE store_id = ? AND is_active = 1 ORDER BY name', [(int) $p['storeId']]);
    }

    private function categoriesGet(array $p): ?array
    {
        $params = [(int) $p['categoryId']];
        $storeSql = '';
        if (isset($p['storeId'])) {
            $storeSql = ' AND store_id = ?';
            $params[] = (int) $p['storeId'];
        }
        return $this->row("SELECT id, store_id, name FROM categories WHERE id = ?{$storeSql} AND is_active = 1", $params);
    }

    private function categoriesFindByName(array $p): ?array
    {
        return $this->row(
            'SELECT id, name FROM categories WHERE store_id = ? AND is_active = 1 AND LOWER(name) = ? LIMIT 1',
            [(int) $p['storeId'], strtolower(trim($p['name']))]
        );
    }

    private function categoriesInsert(array $p): int
    {
        $d = $p['data'];
        $name = trim($d['name']);
        if ($name === '') {
            throw new \RuntimeException('Category name is required');
        }
        return $this->insert('categories', [
            'store_id' => (int) $d['store_id'],
            'name' => $name,
            'is_active' => 1,
            'created_at' => now(),
        ]);
    }

    private function categoriesUpdate(array $p): bool
    {
        $values = ['updated_at' => now()];
        if (array_key_exists('name', $p['patch'])) {
            $values['name'] = trim($p['patch']['name']);
        }
        if (array_key_exists('is_active', $p['patch'])) {
            $values['is_active'] = $p['patch']['is_active'];
        }
        $query = DB::table('categories')->where('id', (int) $p['categoryId']);
        if (isset($p['storeId'])) {
            $query->where('store_id', (int) $p['storeId']);
        }
        $query->update($values);
        return true;
    }

    private function categoriesRemove(array $p): bool
    {
        return $this->categoriesUpdate([
            'categoryId' => $p['categoryId'],
            'storeId' => $p['storeId'] ?? null,
            'patch' => ['is_active' => 0],
        ]);
    }

    private function itemsInsert(array $p): int
    {
        $d = $p['data'];
        return $this->insert('items', [
            'store_id' => (int) $d['store_id'],
            'category_id' => (int) $d['category_id'],
            'name' => $d['name'],
            'barcode' => $d['barcode'] ?? null,
            'image_uri' => $d['image_uri'] ?? null,
            'sell_by' => $d['sell_by'],
            'fraction_unit' => $d['fraction_unit'] ?? null,
            'selling_price' => $d['selling_price'],
            'cost_price' => $d['cost_price'],
            'stock_qty' => $d['stock_qty'] ?? 0,
            'min_stock' => $d['min_stock'] ?? null,
            'max_stock' => $d['max_stock'] ?? null,
            'expiration_date' => $d['expiration_date'] ?? null,
            'is_active' => 1,
            'created_at' => now(),
        ]);
    }

    private function itemsListByStore(array $p): array
    {
        return $this->rows(
            'SELECT i.*, c.name AS category_name FROM items i JOIN categories c ON c.id = i.category_id WHERE i.store_id = ? AND i.is_active = 1 ORDER BY i.name',
            [(int) $p['storeId']]
        );
    }

    private function itemsGet(array $p): ?array
    {
        $params = [(int) $p['itemId']];
        $storeSql = '';
        if (isset($p['storeId'])) {
            $storeSql = ' AND store_id = ?';
            $params[] = (int) $p['storeId'];
        }
        return $this->row("SELECT * FROM items WHERE id = ?{$storeSql}", $params);
    }

    private function itemsGetWithCategory(array $p): ?array
    {
        return $this->row(
            'SELECT i.id, i.category_id, c.name AS category_name, i.name, i.barcode, i.image_uri, i.sell_by, i.fraction_unit, i.selling_price, i.cost_price, i.stock_qty, i.min_stock, i.max_stock, i.expiration_date FROM items i JOIN categories c ON c.id = i.category_id WHERE i.id = ? AND i.store_id = ? AND i.is_active = 1',
            [(int) $p['itemId'], (int) $p['storeId']]
        );
    }

    private function itemsUpdate(array $p): bool
    {
        $values = ['updated_at' => now()];
        foreach (['category_id', 'name', 'barcode', 'image_uri', 'sell_by', 'fraction_unit', 'selling_price', 'cost_price', 'stock_qty', 'min_stock', 'max_stock', 'expiration_date', 'is_active'] as $key) {
            if (array_key_exists($key, $p['patch'])) {
                $values[$key] = $p['patch'][$key];
            }
        }
        $query = DB::table('items')->where('id', (int) $p['itemId']);
        if (isset($p['storeId'])) {
            $query->where('store_id', (int) $p['storeId']);
        }
        $query->update($values);
        return true;
    }

    private function itemsRemove(array $p): bool
    {
        return $this->itemsUpdate([
            'itemId' => $p['itemId'],
            'storeId' => $p['storeId'] ?? null,
            'patch' => ['is_active' => 0],
        ]);
    }

    private function itemsAddStock(array $p): bool
    {
        $this->stockAdd((int) $p['itemId'], (float) $p['qty'], $p['storeId'] ?? null);
        return true;
    }

    private function itemsDeductStock(array $p): bool
    {
        $this->stockDeduct((int) $p['itemId'], (float) $p['qty'], $p['storeId'] ?? null);
        return true;
    }

    private function itemsListLowStocks(array $p): array
    {
        return $this->rows('SELECT i.id, i.name, i.barcode, i.stock_qty, i.min_stock, i.max_stock, i.expiration_date, c.name AS category_name FROM items i JOIN categories c ON c.id = i.category_id WHERE i.store_id = ? AND i.is_active = 1 AND i.min_stock IS NOT NULL AND i.stock_qty <= i.min_stock ORDER BY i.stock_qty ASC, i.name ASC', [(int) $p['storeId']]);
    }

    private function itemsListOverStocks(array $p): array
    {
        return $this->rows('SELECT i.id, i.name, i.barcode, i.stock_qty, i.min_stock, i.max_stock, i.expiration_date, c.name AS category_name FROM items i JOIN categories c ON c.id = i.category_id WHERE i.store_id = ? AND i.is_active = 1 AND i.max_stock IS NOT NULL AND i.stock_qty >= i.max_stock ORDER BY i.stock_qty DESC, i.name ASC', [(int) $p['storeId']]);
    }

    private function itemsListExpiryTracking(array $p): array
    {
        return $this->rows('SELECT i.id, i.name, i.barcode, i.stock_qty, i.expiration_date, i.min_stock, i.max_stock, c.name AS category_name FROM items i JOIN categories c ON c.id = i.category_id WHERE i.store_id = ? AND i.is_active = 1 AND NULLIF(TRIM(COALESCE(i.expiration_date, "")), "") IS NOT NULL ORDER BY i.expiration_date ASC, i.name ASC', [(int) $p['storeId']]);
    }

    private function customersCreate(array $p): int
    {
        $d = $p['payload'];
        return $this->insert('customers', [
            'store_id' => (int) $d['store_id'],
            'customer_name' => trim($d['customer_name']),
            'address' => trim($d['address'] ?? '') ?: null,
            'tin' => trim($d['tin'] ?? '') ?: null,
            'business_style' => trim($d['business_style'] ?? '') ?: null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    private function customersUpsertByIdentity(array $p): ?int
    {
        $d = $p['payload'];
        $name = trim($d['customer_name'] ?? '');
        $address = trim($d['address'] ?? '');
        $tin = trim($d['tin'] ?? '');
        $style = trim($d['business_style'] ?? '');
        if ($name === '') {
            return null;
        }

        $existing = null;
        if ($tin !== '') {
            $existing = DB::table('customers')
                ->where('store_id', (int) $d['store_id'])
                ->whereRaw('LOWER(TRIM(COALESCE(tin, ""))) = LOWER(?)', [$tin])
                ->orderBy('id')
                ->value('id');
        }
        if (! $existing) {
            $existing = DB::table('customers')
                ->where('store_id', (int) $d['store_id'])
                ->whereRaw('LOWER(TRIM(customer_name)) = LOWER(?)', [$name])
                ->whereRaw('TRIM(COALESCE(address, "")) = ?', [$address])
                ->whereRaw('TRIM(COALESCE(business_style, "")) = ?', [$style])
                ->orderBy('id')
                ->value('id');
        }
        if (! $existing) {
            return $this->customersCreate(['payload' => $d]);
        }
        DB::table('customers')->where('id', $existing)->update([
            'customer_name' => $name,
            'address' => $address ?: null,
            'tin' => $tin ?: null,
            'business_style' => $style ?: null,
            'updated_at' => now(),
        ]);
        return (int) $existing;
    }

    private function inventoryGetNextIncomingNumber(array $p): int
    {
        return ((int) DB::table('incoming')->where('store_id', (int) $p['storeId'])->whereRaw('id_number REGEXP "^[0-9]+$"')->max(DB::raw('CAST(id_number AS UNSIGNED)'))) + 1;
    }

    private function inventoryGetNextOutgoingNumber(array $p): int
    {
        return ((int) DB::table('outgoing_items')->where('store_id', (int) $p['storeId'])->whereRaw('id_number REGEXP "^[0-9]+$"')->max(DB::raw('CAST(id_number AS UNSIGNED)'))) + 1;
    }

    private function inventoryAddIncomingBatch(array $p): string
    {
        $payload = $p['payload'];
        $items = array_values(array_filter($payload['items'], fn ($item) => (float) $item['qty'] > 0));
        if (count($items) === 0) {
            throw new \RuntimeException('At least one incoming item with qty > 0 is required');
        }
        return DB::transaction(function () use ($payload, $items) {
            $storeId = (int) $payload['store_id'];
            $idNumber = trim($payload['id_number'] ?? '') ?: (string) $this->inventoryGetNextIncomingNumber(['storeId' => $storeId]);
            foreach ($items as $line) {
                $item = DB::table('items')->where('id', (int) $line['item_id'])->where('store_id', $storeId)->lockForUpdate()->first();
                $before = (float) ($item->stock_qty ?? 0);
                $incomingId = $this->insert('incoming', [
                    'store_id' => $storeId,
                    'id_number' => $idNumber,
                    'purpose' => $payload['purpose'],
                    'remarks' => trim($payload['remarks'] ?? '') ?: null,
                    'item_id' => (int) $line['item_id'],
                    'qty' => $line['qty'],
                    'cost' => $line['cost'],
                    'selling_price' => $line['selling_price'],
                    'created_by' => (int) $payload['created_by'],
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                $this->stockAdd((int) $line['item_id'], (float) $line['qty'], $storeId);
                $after = $before + (float) $line['qty'];
                DB::table('stock_movements')->insert([
                    'store_id' => $storeId,
                    'item_id' => (int) $line['item_id'],
                    'movement_type' => $payload['purpose'] === 'adjustment' ? 'adjustment' : 'restock',
                    'qty_before' => $before,
                    'qty_change' => $line['qty'],
                    'qty_after' => $after,
                    'reference_type' => 'incoming',
                    'reference_id' => $incomingId,
                    'created_by' => (int) $payload['created_by'],
                    'created_at' => now(),
                ]);
            }
            return $idNumber;
        });
    }

    private function inventoryAddOutgoingBatch(array $p): string
    {
        $payload = $p['payload'];
        $items = array_values(array_filter($payload['items'], fn ($item) => (float) $item['qty'] > 0));
        if (count($items) === 0) {
            throw new \RuntimeException('At least one outgoing item with qty > 0 is required');
        }
        return DB::transaction(function () use ($payload, $items) {
            $storeId = (int) $payload['store_id'];
            $idNumber = trim($payload['id_number'] ?? '') ?: (string) $this->inventoryGetNextOutgoingNumber(['storeId' => $storeId]);
            foreach ($items as $line) {
                $item = DB::table('items')->where('id', (int) $line['item_id'])->where('store_id', $storeId)->lockForUpdate()->first();
                $before = (float) ($item->stock_qty ?? 0);
                $outgoingId = $this->insert('outgoing_items', [
                    'store_id' => $storeId,
                    'id_number' => $idNumber,
                    'purpose' => $payload['purpose'],
                    'remarks' => trim($payload['remarks'] ?? '') ?: null,
                    'item_id' => (int) $line['item_id'],
                    'qty' => $line['qty'],
                    'cost' => $line['cost'],
                    'selling_price' => $line['selling_price'],
                    'created_by' => (int) $payload['created_by'],
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                $this->stockDeduct((int) $line['item_id'], (float) $line['qty'], $storeId);
                $after = $before - (float) $line['qty'];
                DB::table('stock_movements')->insert([
                    'store_id' => $storeId,
                    'item_id' => (int) $line['item_id'],
                    'movement_type' => $payload['purpose'] === 'pull_out' ? 'pull_out' : 'adjustment',
                    'qty_before' => $before,
                    'qty_change' => -((float) $line['qty']),
                    'qty_after' => $after,
                    'reference_type' => 'outgoing_items',
                    'reference_id' => $outgoingId,
                    'created_by' => (int) $payload['created_by'],
                    'created_at' => now(),
                ]);
            }
            return $idNumber;
        });
    }

    private function inventoryAddIncoming(array $p): bool
    {
        $payload = $p['payload'];
        $payload['items'] = [[
            'item_id' => $payload['item_id'],
            'qty' => $payload['qty'],
            'cost' => $payload['cost'],
            'selling_price' => $payload['selling_price'],
        ]];
        $this->inventoryAddIncomingBatch(['payload' => $payload]);
        return true;
    }

    private function inventoryAddOutgoing(array $p): bool
    {
        $payload = $p['payload'];
        $payload['items'] = [[
            'item_id' => $payload['item_id'],
            'qty' => $payload['qty'],
            'cost' => $payload['cost'],
            'selling_price' => $payload['selling_price'],
        ]];
        $this->inventoryAddOutgoingBatch(['payload' => $payload]);
        return true;
    }

    private function inventoryListIncoming(array $p): array
    {
        return $this->rows('SELECT inc.*, it.name AS item_name FROM incoming inc JOIN items it ON it.id = inc.item_id WHERE inc.store_id = ? ORDER BY inc.id DESC LIMIT ?', [(int) $p['storeId'], (int) ($p['limit'] ?? 50)]);
    }

    private function inventoryListOutgoing(array $p): array
    {
        return $this->rows('SELECT og.*, it.name AS item_name FROM outgoing_items og JOIN items it ON it.id = og.item_id WHERE og.store_id = ? ORDER BY og.id DESC LIMIT ?', [(int) $p['storeId'], (int) ($p['limit'] ?? 50)]);
    }

    private function inventoryListIncomingTransactionSummaries(array $p): array
    {
        return $this->rows(
            'SELECT t.id_number,
                    t.purpose,
                    t.line_count,
                    t.total_qty,
                    t.total_cost_amount,
                    t.total_selling_amount,
                    t.latest_created_at,
                    t.remarks
             FROM (
               SELECT s.id_number,
                      MAX(s.id) AS latest_id,
                      MAX(s.purpose) AS purpose,
                      COUNT(*) AS line_count,
                      COALESCE(SUM(s.qty), 0) AS total_qty,
                      COALESCE(SUM(s.qty * s.cost), 0) AS total_cost_amount,
                      COALESCE(SUM(s.qty * s.selling_price), 0) AS total_selling_amount,
                      MAX(s.created_at) AS latest_created_at,
                      MAX(s.remarks) AS remarks
               FROM (
                 SELECT id,
                        COALESCE(NULLIF(TRIM(id_number), ""), "N/A") AS id_number,
                        purpose,
                        remarks,
                        qty,
                        cost,
                        selling_price,
                        created_at
                 FROM incoming
                 WHERE store_id = ?
               ) s
               GROUP BY s.id_number
             ) t
             ORDER BY t.latest_id DESC
             LIMIT ?',
            [(int) $p['storeId'], (int) ($p['limit'] ?? 100)],
        );
    }

    private function inventoryListOutgoingTransactionSummaries(array $p): array
    {
        return $this->rows(
            'SELECT t.id_number,
                    t.purpose,
                    t.line_count,
                    t.total_qty,
                    t.total_cost_amount,
                    t.total_selling_amount,
                    t.latest_created_at,
                    t.remarks
             FROM (
               SELECT s.id_number,
                      MAX(s.id) AS latest_id,
                      MAX(s.purpose) AS purpose,
                      COUNT(*) AS line_count,
                      COALESCE(SUM(s.qty), 0) AS total_qty,
                      COALESCE(SUM(s.qty * s.cost), 0) AS total_cost_amount,
                      COALESCE(SUM(s.qty * s.selling_price), 0) AS total_selling_amount,
                      MAX(s.created_at) AS latest_created_at,
                      MAX(s.remarks) AS remarks
               FROM (
                 SELECT id,
                        COALESCE(NULLIF(TRIM(id_number), ""), "N/A") AS id_number,
                        purpose,
                        remarks,
                        qty,
                        cost,
                        selling_price,
                        created_at
                 FROM outgoing_items
                 WHERE store_id = ?
               ) s
               GROUP BY s.id_number
             ) t
             ORDER BY t.latest_id DESC
             LIMIT ?',
            [(int) $p['storeId'], (int) ($p['limit'] ?? 100)],
        );
    }

    private function inventoryListIncomingTransactionItems(array $p): array
    {
        return $this->rows('SELECT inc.id, inc.id_number, inc.purpose, inc.remarks, inc.item_id, it.name AS item_name, COALESCE(c.name, "Uncategorized") AS category_name, inc.qty, inc.cost, inc.selling_price, inc.created_at FROM incoming inc JOIN items it ON it.id = inc.item_id LEFT JOIN categories c ON c.id = it.category_id WHERE inc.store_id = ? AND COALESCE(NULLIF(TRIM(inc.id_number), ""), "N/A") = ? ORDER BY inc.id ASC', [(int) $p['storeId'], $p['idNumber']]);
    }

    private function inventoryListOutgoingTransactionItems(array $p): array
    {
        return $this->rows('SELECT og.id, og.id_number, og.purpose, og.remarks, og.item_id, it.name AS item_name, COALESCE(c.name, "Uncategorized") AS category_name, og.qty, og.cost, og.selling_price, og.created_at FROM outgoing_items og JOIN items it ON it.id = og.item_id LEFT JOIN categories c ON c.id = it.category_id WHERE og.store_id = ? AND COALESCE(NULLIF(TRIM(og.id_number), ""), "N/A") = ? ORDER BY og.id ASC', [(int) $p['storeId'], $p['idNumber']]);
    }

    private function inventoryListStockMovements(array $p): array
    {
        return $this->rows('SELECT sm.*, it.name AS item_name, u.name AS created_by_name FROM stock_movements sm JOIN items it ON it.id = sm.item_id LEFT JOIN users u ON u.id = sm.created_by WHERE sm.store_id = ? ORDER BY sm.id DESC LIMIT ?', [(int) $p['storeId'], (int) ($p['limit'] ?? 100)]);
    }

    private function salesCompleteSale(array $p): array
    {
        $payload = $p['payload'];
        return DB::transaction(function () use ($payload) {
            $storeId = (int) $payload['store_id'];
            $receiptNo = $this->nextReceiptNo($storeId);
            $saleId = $this->insert('sales', [
                'store_id' => $storeId,
                'receipt_no' => $receiptNo,
                'customer_id' => $payload['customer_id'] ?? null,
                'cashier_user_id' => (int) $payload['cashier_user_id'],
                'status' => 'completed',
                'subtotal' => $payload['subtotal'],
                'discount_type' => $payload['discount_type'] ?? null,
                'discount_value' => $payload['discount_value'] ?? null,
                'discount_amount' => $payload['discount_amount'],
                'net_total' => $payload['net_total'],
                'payment_method' => $payload['payment_method'],
                'payment_reference' => $payload['payment_reference'] ?? null,
                'amount_tendered' => $payload['amount_tendered'] ?? 0,
                'change_amount' => $payload['change_amount'] ?? 0,
                'vatable_sales' => $payload['vatable_sales'],
                'vat_amount' => $payload['vat_amount'],
                'vat_exempt_sales' => $payload['vat_exempt_sales'],
                'sold_at' => $payload['sold_at'] ?? now(),
                'created_at' => now(),
            ]);

            foreach ($payload['items'] as $line) {
                $before = (float) DB::table('items')->where('id', (int) $line['item_id'])->where('store_id', $storeId)->lockForUpdate()->value('stock_qty');
                DB::table('sale_items')->insert([
                    'sale_id' => $saleId,
                    'item_id' => (int) $line['item_id'],
                    'item_name' => $line['item_name'],
                    'item_barcode' => $line['item_barcode'] ?? null,
                    'qty' => $line['qty'],
                    'unit_price' => $line['unit_price'],
                    'gross_sales' => $line['gross_sales'],
                    'discount' => $line['discount'],
                    'net_sales' => $line['net_sales'],
                    'cost_price' => $line['cost_price'],
                    'profit' => $line['profit'],
                    'created_at' => now(),
                ]);
                $this->stockDeduct((int) $line['item_id'], (float) $line['qty'], $storeId);
                $after = $before - (float) $line['qty'];
                DB::table('stock_movements')->insert([
                    'store_id' => $storeId,
                    'item_id' => (int) $line['item_id'],
                    'movement_type' => 'sale',
                    'qty_before' => $before,
                    'qty_change' => -((float) $line['qty']),
                    'qty_after' => $after,
                    'reference_type' => 'sales',
                    'reference_id' => $saleId,
                    'created_by' => (int) $payload['cashier_user_id'],
                    'created_at' => now(),
                ]);
            }

            return ['saleId' => $saleId, 'receiptNo' => $receiptNo];
        });
    }

    private function salesVoidSale(array $p): array
    {
        $payload = $p['payload'];
        return DB::transaction(function () use ($payload) {
            $sale = DB::table('sales')->where('id', (int) $payload['saleId'])->where('store_id', (int) $payload['storeId'])->lockForUpdate()->first();
            if (! $sale) {
                throw new \RuntimeException('Sale not found.');
            }
            if ($sale->status === 'void') {
                throw new \RuntimeException('Sale is already voided.');
            }
            if ($sale->status !== 'completed') {
                throw new \RuntimeException('Only completed sales can be voided.');
            }
            $restoredQty = 0;
            foreach (DB::table('sale_items')->where('sale_id', $sale->id)->orderBy('id')->get() as $line) {
                $qty = (float) $line->qty;
                if ($qty <= 0) {
                    continue;
                }
                $before = (float) DB::table('items')->where('id', $line->item_id)->where('store_id', (int) $payload['storeId'])->lockForUpdate()->value('stock_qty');
                $this->stockAdd((int) $line->item_id, $qty, (int) $payload['storeId']);
                $after = $before + $qty;
                $restoredQty += $qty;
                DB::table('stock_movements')->insert([
                    'store_id' => (int) $payload['storeId'],
                    'item_id' => $line->item_id,
                    'movement_type' => 'void',
                    'qty_before' => $before,
                    'qty_change' => $qty,
                    'qty_after' => $after,
                    'reference_type' => 'sales',
                    'reference_id' => $sale->id,
                    'created_by' => (int) $payload['voidedBy'],
                    'created_at' => now(),
                ]);
            }
            DB::table('sales')->where('id', $sale->id)->update(['status' => 'void']);
            return ['saleId' => (int) $sale->id, 'voidAmount' => (float) $sale->net_total, 'restoredQty' => $restoredQty];
        });
    }

    private function salesGetReceipt(array $p): array
    {
        return [
            'sale' => $this->row('SELECT * FROM sales WHERE id = ?', [(int) $p['saleId']]),
            'items' => $this->rows('SELECT * FROM sale_items WHERE sale_id = ? ORDER BY id', [(int) $p['saleId']]),
        ];
    }

    private function salesListReceipts(array $p): array
    {
        $o = $p['options'];
        $where = ['s.store_id = ?'];
        $params = [(int) $o['storeId']];
        if (! empty($o['dateFrom'])) {
            $where[] = 'DATE(COALESCE(s.sold_at, s.created_at)) >= DATE(?)';
            $params[] = $o['dateFrom'];
        }
        if (! empty($o['dateTo'])) {
            $where[] = 'DATE(COALESCE(s.sold_at, s.created_at)) <= DATE(?)';
            $params[] = $o['dateTo'];
        }
        if (! empty($o['beforeDateExclusive'])) {
            $where[] = 'DATE(COALESCE(s.sold_at, s.created_at)) < DATE(?)';
            $params[] = $o['beforeDateExclusive'];
        }
        if (($o['paymentMethod'] ?? 'all') !== 'all') {
            $where[] = 's.payment_method = ?';
            $params[] = $o['paymentMethod'];
        }
        if (($o['status'] ?? 'completed') !== 'all') {
            $where[] = 's.status = ?';
            $params[] = $o['status'] ?? 'completed';
        }
        $params[] = (int) ($o['limit'] ?? 100);
        $params[] = (int) ($o['offset'] ?? 0);
        return $this->rows('SELECT s.id, s.receipt_no, s.status, s.payment_method, s.net_total, s.sold_at, c.customer_name FROM sales s LEFT JOIN customers c ON c.id = s.customer_id WHERE '.implode(' AND ', $where).' ORDER BY COALESCE(s.sold_at, s.created_at) DESC, s.id DESC LIMIT ? OFFSET ?', $params);
    }

    private function salesGetReceiptDetail(array $p): ?array
    {
        $params = [(int) $p['saleId']];
        $storeSql = '';
        if (isset($p['storeId'])) {
            $storeSql = ' AND s.store_id = ?';
            $params[] = (int) $p['storeId'];
        }
        $sale = $this->row('SELECT s.id, s.receipt_no, s.status, s.sold_at, s.subtotal, s.discount_type, s.discount_value, s.discount_amount, s.net_total, s.amount_tendered, s.change_amount, s.vatable_sales, s.vat_amount, s.vat_exempt_sales, s.payment_method, st.name AS store_name, st.address AS store_address, st.tin AS store_tin, st.phone AS store_phone, c.customer_name, c.address AS customer_address, c.tin AS customer_tin, c.business_style AS customer_business_style, NULLIF(TRIM(COALESCE(u.username, u.name)), "") AS cashier_name FROM sales s JOIN stores st ON st.id = s.store_id LEFT JOIN customers c ON c.id = s.customer_id LEFT JOIN users u ON u.id = s.cashier_user_id WHERE s.id = ?'.$storeSql.' LIMIT 1', $params);
        if (! $sale) {
            return null;
        }
        return [
            'sale' => $sale,
            'items' => $this->rows('SELECT id, item_name, item_barcode, qty, unit_price, net_sales FROM sale_items WHERE sale_id = ? ORDER BY id', [(int) $p['saleId']]),
        ];
    }

    private function salesGetDailyReport(array $p): array
    {
        $storeId = (int) $p['storeId'];
        $date = $p['businessDate'];
        $stocks = DB::table('items')->where('store_id', $storeId)->where('is_active', 1)->count();
        $sales = $this->row('SELECT COALESCE(SUM(net_total), 0) AS total_sales, COUNT(*) AS sales_count, COALESCE(AVG(net_total), 0) AS avg_sales FROM sales WHERE store_id = ? AND status = "completed" AND DATE(COALESCE(sold_at, created_at)) = DATE(?)', [$storeId, $date]);
        $profit = $this->row('SELECT COALESCE(SUM(si.profit), 0) AS profits FROM sale_items si JOIN sales s ON s.id = si.sale_id WHERE s.store_id = ? AND s.status = "completed" AND DATE(COALESCE(s.sold_at, s.created_at)) = DATE(?)', [$storeId, $date]);
        $topStock = $this->row('SELECT si.item_name, SUM(si.qty) AS qty FROM sale_items si JOIN sales s ON s.id = si.sale_id WHERE s.store_id = ? AND s.status = "completed" AND DATE(COALESCE(s.sold_at, s.created_at)) = DATE(?) GROUP BY si.item_name ORDER BY qty DESC, si.item_name ASC LIMIT 1', [$storeId, $date]);
        $topCategory = $this->row('SELECT c.name AS category_name, SUM(si.qty) AS qty FROM sale_items si JOIN sales s ON s.id = si.sale_id JOIN items i ON i.id = si.item_id JOIN categories c ON c.id = i.category_id WHERE s.store_id = ? AND s.status = "completed" AND DATE(COALESCE(s.sold_at, s.created_at)) = DATE(?) GROUP BY c.name ORDER BY qty DESC, c.name ASC LIMIT 1', [$storeId, $date]);
        $payments = $this->rows('SELECT payment_method, COALESCE(SUM(net_total), 0) AS total FROM sales WHERE store_id = ? AND status = "completed" AND DATE(COALESCE(sold_at, created_at)) = DATE(?) GROUP BY payment_method ORDER BY total DESC', [$storeId, $date]);
        $soldBy = $this->row('SELECT COALESCE(NULLIF(TRIM(COALESCE(u.username, u.name)), ""), "Unknown User") AS cashier_name, COUNT(*) AS sales_count FROM sales s LEFT JOIN users u ON u.id = s.cashier_user_id WHERE s.store_id = ? AND s.status = "completed" AND DATE(COALESCE(s.sold_at, s.created_at)) = DATE(?) GROUP BY cashier_name ORDER BY sales_count DESC, cashier_name ASC LIMIT 1', [$storeId, $date]);
        return [
            'stocksCount' => (int) $stocks,
            'totalSales' => (float) ($sales['total_sales'] ?? 0),
            'profits' => (float) ($profit['profits'] ?? 0),
            'topStockLabel' => $topStock ? $topStock['item_name'].' : '.(float) $topStock['qty'] : 'N/A',
            'topCategoryLabel' => $topCategory ? $topCategory['category_name'].' : '.(float) $topCategory['qty'] : 'N/A',
            'salesCount' => (int) ($sales['sales_count'] ?? 0),
            'paymentBreakdownLabel' => count($payments) ? implode(', ', array_map(fn ($r) => $r['payment_method'].': P'.number_format((float) $r['total'], 2, '.', ''), $payments)) : 'N/A',
            'averageSales' => (float) ($sales['avg_sales'] ?? 0),
            'soldByLabel' => $soldBy['cashier_name'] ?? 'N/A',
        ];
    }

    private function salesGetItemRankingReport(array $p): array
    {
        $x = $p['payload'];
        $start = min($x['dateFrom'], $x['dateTo']);
        $end = max($x['dateFrom'], $x['dateTo']);
        $where = ['s.store_id = ?', 's.status = "completed"', 'DATE(COALESCE(s.sold_at, s.created_at)) BETWEEN DATE(?) AND DATE(?)'];
        $params = [(int) $x['storeId'], $start, $end];
        if (! empty($x['categoryId'])) {
            $where[] = 'i.category_id = ?';
            $params[] = (int) $x['categoryId'];
        }
        $params[] = (int) ($x['limit'] ?? 300);
        return $this->rows('SELECT si.item_id, si.item_name, COALESCE(c.name, "Uncategorized") AS category_name, COALESCE(SUM(si.qty), 0) AS total_qty_sold, COALESCE(SUM(si.net_sales), 0) AS total_amount_sold FROM sale_items si JOIN sales s ON s.id = si.sale_id LEFT JOIN items i ON i.id = si.item_id LEFT JOIN categories c ON c.id = i.category_id WHERE '.implode(' AND ', $where).' GROUP BY si.item_id, si.item_name, category_name ORDER BY total_qty_sold DESC, total_amount_sold DESC, si.item_name ASC LIMIT ?', $params);
    }

    private function salesGetSalesSummaryByRange(array $p): array
    {
        $x = $p['payload'];
        return $this->row('SELECT COALESCE(SUM(subtotal), 0) AS gross_sales, COALESCE(SUM(discount_amount), 0) AS total_discounts, COALESCE(SUM(net_total), 0) AS net_sales, COUNT(*) AS total_transactions, COALESCE(AVG(net_total), 0) AS average_sale FROM sales WHERE store_id = ? AND status = "completed" AND DATE(COALESCE(sold_at, created_at)) BETWEEN DATE(?) AND DATE(?)', [(int) $x['storeId'], min($x['dateFrom'], $x['dateTo']), max($x['dateFrom'], $x['dateTo'])]);
    }

    private function salesGetDailySalesTotals(array $p): array
    {
        $x = $p['payload'];
        return $this->rows('SELECT DATE(COALESCE(sold_at, created_at)) AS business_date, COALESCE(SUM(net_total), 0) AS total_sales, COUNT(*) AS total_transactions FROM sales WHERE store_id = ? AND status = "completed" AND DATE(COALESCE(sold_at, created_at)) BETWEEN DATE(?) AND DATE(?) GROUP BY business_date ORDER BY business_date ASC', [(int) $x['storeId'], min($x['dateFrom'], $x['dateTo']), max($x['dateFrom'], $x['dateTo'])]);
    }

    private function salesGetGrossProfitByRange(array $p): array
    {
        $x = $p['payload'];
        $start = min($x['dateFrom'], $x['dateTo']);
        $end = max($x['dateFrom'], $x['dateTo']);
        $where = ['s.store_id = ?', 's.status = "completed"', 'DATE(COALESCE(s.sold_at, s.created_at)) BETWEEN DATE(?) AND DATE(?)'];
        $params = [(int) $x['storeId'], $start, $end];
        if (! empty($x['categoryId'])) {
            $where[] = 'i.category_id = ?';
            $params[] = (int) $x['categoryId'];
        }
        $totals = $this->row('SELECT COALESCE(SUM(si.net_sales), 0) AS total_amount_sold, COALESCE(SUM(si.profit), 0) AS total_profit FROM sale_items si JOIN sales s ON s.id = si.sale_id LEFT JOIN items i ON i.id = si.item_id WHERE '.implode(' AND ', $where), $params);
        $rows = $this->rows('SELECT si.item_id, si.item_name, COALESCE(c.name, "Uncategorized") AS category_name, COALESCE(SUM(si.qty), 0) AS total_qty_sold, COALESCE(SUM(si.net_sales), 0) AS total_amount_sold, COALESCE(SUM(si.profit), 0) AS gross_profit FROM sale_items si JOIN sales s ON s.id = si.sale_id LEFT JOIN items i ON i.id = si.item_id LEFT JOIN categories c ON c.id = i.category_id WHERE '.implode(' AND ', $where).' GROUP BY si.item_id, si.item_name, category_name ORDER BY gross_profit DESC, total_amount_sold DESC, si.item_name ASC LIMIT ?', [...$params, (int) ($x['limit'] ?? 300)]);
        return ['total_amount_sold' => (float) ($totals['total_amount_sold'] ?? 0), 'total_profit' => (float) ($totals['total_profit'] ?? 0), 'rows' => $rows];
    }

    private function appSettingsGetBusinessDateTime(): string
    {
        $mode = DB::table('app_settings')->where('key', 'app_business_date_mode')->value('value') ?: 'auto';
        $value = DB::table('app_settings')->where('key', 'app_business_datetime')->value('value');
        if (! $value || $mode === 'auto') {
            $value = now()->format('Y-m-d H:i:s');
            DB::table('app_settings')->updateOrInsert(['key' => 'app_business_datetime'], ['value' => $value, 'updated_at' => now()]);
            DB::table('app_settings')->updateOrInsert(['key' => 'app_business_date_mode'], ['value' => 'auto', 'updated_at' => now()]);
        }
        return $value;
    }

    private function appSettingsGetBusinessDate(): string
    {
        return substr($this->appSettingsGetBusinessDateTime(), 0, 10);
    }

    private function appSettingsSetBusinessDate(array $p): string
    {
        $date = trim($p['businessDate']);
        if (! preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            throw new \RuntimeException('Invalid business date. Expected YYYY-MM-DD.');
        }
        $time = substr($this->appSettingsGetBusinessDateTime(), 11, 8) ?: now()->format('H:i:s');
        $next = "{$date} {$time}";
        DB::table('app_settings')->updateOrInsert(['key' => 'app_business_datetime'], ['value' => $next, 'updated_at' => now()]);
        DB::table('app_settings')->updateOrInsert(['key' => 'app_business_date_mode'], ['value' => 'manual', 'updated_at' => now()]);
        return $next;
    }

    private function appSettingsResetBusinessDateToToday(): string
    {
        $now = now()->format('Y-m-d H:i:s');
        DB::table('app_settings')->updateOrInsert(['key' => 'app_business_datetime'], ['value' => $now, 'updated_at' => now()]);
        DB::table('app_settings')->updateOrInsert(['key' => 'app_business_date_mode'], ['value' => 'auto', 'updated_at' => now()]);
        return $now;
    }

    private function summary(array $filters): array
    {
        $where = ['store_id = ?', 'COALESCE(sold_at, created_at) >= ?', 'COALESCE(sold_at, created_at) <= ?'];
        $params = [(int) $filters['store_id'], $filters['from_datetime'], $filters['to_datetime']];
        if (isset($filters['cashier_user_id'])) {
            $where[] = 'cashier_user_id = ?';
            $params[] = (int) $filters['cashier_user_id'];
        }
        return $this->row('SELECT COALESCE(SUM(CASE WHEN status = "completed" THEN subtotal ELSE 0 END), 0) AS gross_sales, COALESCE(SUM(CASE WHEN status = "completed" THEN discount_amount ELSE 0 END), 0) AS total_discounts, COALESCE(SUM(CASE WHEN status = "completed" THEN net_total ELSE 0 END), 0) AS net_sales, COALESCE(SUM(CASE WHEN status = "completed" THEN vatable_sales ELSE 0 END), 0) AS vatable_sales, COALESCE(SUM(CASE WHEN status = "completed" THEN vat_amount ELSE 0 END), 0) AS vat_amount, COALESCE(SUM(CASE WHEN status = "completed" THEN vat_exempt_sales ELSE 0 END), 0) AS vat_exempt_sales, COALESCE(SUM(CASE WHEN status = "completed" AND payment_method = "cash" THEN net_total ELSE 0 END), 0) AS cash_sales, COALESCE(SUM(CASE WHEN status = "completed" AND payment_method IN ("debit_card", "credit_card") THEN net_total ELSE 0 END), 0) AS card_sales, COALESCE(SUM(CASE WHEN status = "completed" AND payment_method = "e_wallet" THEN net_total ELSE 0 END), 0) AS ewallet_sales, COALESCE(COUNT(CASE WHEN status = "completed" THEN 1 END), 0) AS total_transactions, COALESCE(COUNT(CASE WHEN status = "void" THEN 1 END), 0) AS void_count, COALESCE(SUM(CASE WHEN status = "void" THEN net_total ELSE 0 END), 0) AS void_amount FROM sales WHERE '.implode(' AND ', $where), $params);
    }

    private function readingsGetCashierSalesSummary(array $p): array { return $this->summary($p['payload']); }
    private function readingsGetStoreSalesSummary(array $p): array { return $this->summary($p['payload']); }
    private function readingsGetStoreSalesSummaryByBusinessDate(array $p): array
    {
        $x = $p['payload'];
        return $this->summary(['store_id' => $x['store_id'], 'from_datetime' => $x['business_date'].' 00:00:00', 'to_datetime' => $x['business_date'].' 23:59:59']);
    }
    private function readingsGetCashierSalesSummaryByBusinessDate(array $p): array
    {
        $x = $p['payload'];
        return $this->summary(['store_id' => $x['store_id'], 'cashier_user_id' => $x['cashier_user_id'], 'from_datetime' => $x['business_date'].' 00:00:00', 'to_datetime' => $x['business_date'].' 23:59:59']);
    }

    private function readingsCreateTenderDeclaration(array $p): int
    {
        $x = $p['payload'];
        $declared = (float) $x['declared_cash'] + (float) ($x['declared_card'] ?? 0) + (float) ($x['declared_ewallet'] ?? 0);
        return $this->insert('tender_declarations', [
            'store_id' => (int) $x['store_id'],
            'cashier_user_id' => (int) $x['cashier_user_id'],
            'shift_started_at' => $x['shift_started_at'],
            'shift_ended_at' => $x['shift_ended_at'] ?? null,
            'opening_cash' => $x['opening_cash'],
            'expected_cash' => $x['expected_cash'],
            'expected_card' => $x['expected_card'] ?? 0,
            'expected_ewallet' => $x['expected_ewallet'] ?? 0,
            'declared_cash' => $x['declared_cash'],
            'declared_card' => $x['declared_card'] ?? 0,
            'declared_ewallet' => $x['declared_ewallet'] ?? 0,
            'variance' => $declared - (float) $x['expected_cash'],
            'notes' => $x['notes'] ?? null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    private function readingsListTenderDeclarations(array $p): array
    {
        $where = ['td.store_id = ?'];
        $params = [(int) $p['storeId']];
        if (isset($p['cashierUserId'])) { $where[] = 'td.cashier_user_id = ?'; $params[] = (int) $p['cashierUserId']; }
        if (! empty($p['businessDate'])) { $where[] = 'DATE(COALESCE(td.shift_started_at, td.created_at)) = DATE(?)'; $params[] = $p['businessDate']; }
        $params[] = (int) ($p['limit'] ?? 100);
        return $this->rows('SELECT td.*, NULLIF(TRIM(COALESCE(u.username, u.name)), "") AS cashier_name FROM tender_declarations td LEFT JOIN users u ON u.id = td.cashier_user_id WHERE '.implode(' AND ', $where).' ORDER BY td.id DESC LIMIT ?', $params);
    }

    private function readingsHasCashierTenderDeclarationOnBusinessDate(array $p): bool
    {
        $x = $p['payload'];
        return DB::table('tender_declarations')->where('store_id', (int) $x['store_id'])->where('cashier_user_id', (int) $x['cashier_user_id'])->whereRaw('DATE(COALESCE(shift_started_at, created_at)) <= DATE(?)', [$x['business_date']])->whereRaw('DATE(COALESCE(shift_ended_at, shift_started_at, created_at)) >= DATE(?)', [$x['business_date']])->exists();
    }

    private function readingsCreateXReading(array $p): int
    {
        $x = $p['payload'];
        return $this->insert('x_readings', [
            'store_id' => (int) $x['store_id'], 'cashier_user_id' => (int) $x['cashier_user_id'],
            'from_datetime' => $x['from_datetime'], 'to_datetime' => $x['to_datetime'],
            'gross_sales' => $x['gross_sales'] ?? 0, 'total_discounts' => $x['total_discounts'] ?? 0, 'net_sales' => $x['net_sales'] ?? 0,
            'vatable_sales' => $x['vatable_sales'] ?? 0, 'vat_amount' => $x['vat_amount'] ?? 0, 'vat_exempt_sales' => $x['vat_exempt_sales'] ?? 0,
            'cash_sales' => $x['cash_sales'] ?? 0, 'card_sales' => $x['card_sales'] ?? 0, 'ewallet_sales' => $x['ewallet_sales'] ?? 0,
            'total_transactions' => $x['total_transactions'] ?? 0, 'void_count' => $x['void_count'] ?? 0, 'void_amount' => $x['void_amount'] ?? 0,
            'generated_at' => now(),
        ]);
    }

    private function readingsListXReadings(array $p): array
    {
        $where = ['xr.store_id = ?'];
        $params = [(int) $p['storeId']];
        if (isset($p['cashierUserId'])) { $where[] = 'xr.cashier_user_id = ?'; $params[] = (int) $p['cashierUserId']; }
        if (! empty($p['businessDate'])) { $where[] = 'DATE(COALESCE(xr.to_datetime, xr.from_datetime, xr.generated_at)) = DATE(?)'; $params[] = $p['businessDate']; }
        $params[] = (int) ($p['limit'] ?? 100);
        return $this->rows('SELECT xr.*, NULLIF(TRIM(COALESCE(u.username, u.name)), "") AS cashier_name FROM x_readings xr LEFT JOIN users u ON u.id = xr.cashier_user_id WHERE '.implode(' AND ', $where).' ORDER BY xr.id DESC LIMIT ?', $params);
    }

    private function readingsHasCashierXReadingOnBusinessDate(array $p): bool
    {
        $x = $p['payload'];
        return DB::table('x_readings')->where('store_id', (int) $x['store_id'])->where('cashier_user_id', (int) $x['cashier_user_id'])->whereRaw('DATE(COALESCE(to_datetime, from_datetime, generated_at)) = DATE(?)', [$x['business_date']])->exists();
    }

    private function readingsGetZReadingValidation(array $p): array
    {
        $x = $p['payload'];
        $rows = $this->rows('SELECT src.cashier_user_id, NULLIF(TRIM(COALESCE(u.username, u.name)), "") AS cashier_name FROM (SELECT DISTINCT cashier_user_id FROM sales WHERE store_id = ? AND cashier_user_id IS NOT NULL AND status IN ("completed", "void") AND DATE(COALESCE(sold_at, created_at)) = DATE(?)) src LEFT JOIN users u ON u.id = src.cashier_user_id ORDER BY src.cashier_user_id', [(int) $x['store_id'], $x['business_date']]);
        $normalized = array_map(function ($r) use ($x) {
            $tender = $this->readingsHasCashierTenderDeclarationOnBusinessDate(['payload' => ['store_id' => $x['store_id'], 'cashier_user_id' => $r['cashier_user_id'], 'business_date' => $x['business_date']]]);
            $xr = $this->readingsHasCashierXReadingOnBusinessDate(['payload' => ['store_id' => $x['store_id'], 'cashier_user_id' => $r['cashier_user_id'], 'business_date' => $x['business_date']]]);
            return ['cashier_user_id' => (int) $r['cashier_user_id'], 'cashier_name' => $r['cashier_name'], 'has_tender_declaration' => $tender, 'has_x_reading' => $xr];
        }, $rows);
        $missing = array_values(array_filter($normalized, fn ($r) => ! $r['has_tender_declaration'] || ! $r['has_x_reading']));
        return ['total_cashiers' => count($normalized), 'is_ready' => count($missing) === 0, 'missing_cashiers' => $missing];
    }

    private function readingsCreateZReading(array $p): int
    {
        $x = $p['payload'];
        return $this->insert('z_readings', [
            'store_id' => (int) $x['store_id'], 'generated_by' => (int) $x['generated_by'], 'business_date' => $x['business_date'],
            'from_datetime' => $x['from_datetime'], 'to_datetime' => $x['to_datetime'],
            'gross_sales' => $x['gross_sales'] ?? 0, 'total_discounts' => $x['total_discounts'] ?? 0, 'net_sales' => $x['net_sales'] ?? 0,
            'vatable_sales' => $x['vatable_sales'] ?? 0, 'vat_amount' => $x['vat_amount'] ?? 0, 'vat_exempt_sales' => $x['vat_exempt_sales'] ?? 0,
            'cash_sales' => $x['cash_sales'] ?? 0, 'card_sales' => $x['card_sales'] ?? 0, 'ewallet_sales' => $x['ewallet_sales'] ?? 0,
            'total_transactions' => $x['total_transactions'] ?? 0, 'void_count' => $x['void_count'] ?? 0, 'void_amount' => $x['void_amount'] ?? 0,
            'tender_declaration_id' => $x['tender_declaration_id'] ?? null, 'generated_at' => now(),
        ]);
    }

    private function readingsListZReadings(array $p): array
    {
        $where = ['zr.store_id = ?'];
        $params = [(int) $p['storeId']];
        if (! empty($p['businessDate'])) { $where[] = 'DATE(zr.business_date) = DATE(?)'; $params[] = $p['businessDate']; }
        $params[] = (int) ($p['limit'] ?? 100);
        return $this->rows('SELECT zr.*, NULLIF(TRIM(COALESCE(u.username, u.name)), "") AS generated_by_name FROM z_readings zr LEFT JOIN users u ON u.id = zr.generated_by WHERE '.implode(' AND ', $where).' ORDER BY zr.id DESC LIMIT ?', $params);
    }

    private function readingsHasStoreZReadingOnBusinessDate(array $p): bool
    {
        return DB::table('z_readings')->where('store_id', (int) $p['payload']['store_id'])->whereDate('business_date', $p['payload']['business_date'])->exists();
    }

    private function readingsGetLatestStoreZReadingBusinessDate(array $p): ?string
    {
        return DB::table('z_readings')->where('store_id', (int) $p['payload']['store_id'])->max('business_date') ?: null;
    }

    private function readingsListSalesReadingReceipts(array $p): array
    {
        $x = $p['payload'];
        $rows = $this->rows('SELECT * FROM (
            SELECT "tender" AS entry_type, td.id AS entry_id, DATE(COALESCE(td.shift_started_at, td.created_at)) AS business_date, COALESCE(td.shift_ended_at, td.shift_started_at, td.created_at) AS event_datetime, NULLIF(TRIM(COALESCE(u.username, u.name)), "") AS cashier_name, td.expected_cash AS expected_total, (td.declared_cash + td.declared_card + td.declared_ewallet) AS declared_total, td.variance AS variance, NULL AS net_sales, NULL AS total_transactions FROM tender_declarations td LEFT JOIN users u ON u.id = td.cashier_user_id WHERE td.store_id = ? AND DATE(COALESCE(td.shift_started_at, td.created_at)) BETWEEN DATE(?) AND DATE(?)
            UNION ALL
            SELECT "x_reading", xr.id, DATE(COALESCE(xr.to_datetime, xr.from_datetime, xr.generated_at)), COALESCE(xr.to_datetime, xr.from_datetime, xr.generated_at), NULLIF(TRIM(COALESCE(u.username, u.name)), ""), NULL, NULL, NULL, xr.net_sales, xr.total_transactions FROM x_readings xr LEFT JOIN users u ON u.id = xr.cashier_user_id WHERE xr.store_id = ? AND DATE(COALESCE(xr.to_datetime, xr.from_datetime, xr.generated_at)) BETWEEN DATE(?) AND DATE(?)
            UNION ALL
            SELECT "z_reading", zr.id, zr.business_date, COALESCE(zr.generated_at, zr.to_datetime, zr.from_datetime), NULLIF(TRIM(COALESCE(u.username, u.name)), ""), NULL, NULL, NULL, zr.net_sales, zr.total_transactions FROM z_readings zr LEFT JOIN users u ON u.id = zr.generated_by WHERE zr.store_id = ? AND DATE(zr.business_date) BETWEEN DATE(?) AND DATE(?)
        ) src WHERE (? = "all" OR src.entry_type = ?) ORDER BY DATE(src.business_date) DESC, src.event_datetime DESC, src.entry_id DESC LIMIT ? OFFSET ?', [
            (int) $x['store_id'], min($x['date_from'], $x['date_to']), max($x['date_from'], $x['date_to']),
            (int) $x['store_id'], min($x['date_from'], $x['date_to']), max($x['date_from'], $x['date_to']),
            (int) $x['store_id'], min($x['date_from'], $x['date_to']), max($x['date_from'], $x['date_to']),
            $x['entry_type'] ?? 'all', $x['entry_type'] ?? 'all', (int) ($x['limit'] ?? 300), (int) ($x['offset'] ?? 0),
        ]);
        return $rows;
    }

    private function readingsGetSalesReadingReceiptDetail(array $p): ?array
    {
        $x = $p['payload'];
        $tableMap = ['tender' => 'tender_declarations', 'x_reading' => 'x_readings', 'z_reading' => 'z_readings'];
        if (! isset($tableMap[$x['entry_type']])) {
            return null;
        }
        if ($x['entry_type'] === 'tender') {
            $row = $this->row('SELECT td.id, st.name AS store_name, st.address AS store_address, st.tin AS store_tin, st.phone AS store_phone, NULLIF(TRIM(COALESCE(u.username, u.name)), "") AS cashier_name, td.shift_started_at, td.shift_ended_at, td.opening_cash, td.expected_cash, td.expected_card, td.expected_ewallet, td.declared_cash, td.declared_card, td.declared_ewallet, td.variance, td.notes, td.created_at FROM tender_declarations td JOIN stores st ON st.id = td.store_id LEFT JOIN users u ON u.id = td.cashier_user_id WHERE td.store_id = ? AND td.id = ? LIMIT 1', [(int) $x['store_id'], (int) $x['entry_id']]);
        } elseif ($x['entry_type'] === 'x_reading') {
            $row = $this->row('SELECT xr.id, st.name AS store_name, st.address AS store_address, st.tin AS store_tin, st.phone AS store_phone, NULLIF(TRIM(COALESCE(u.username, u.name)), "") AS cashier_name, xr.from_datetime, xr.to_datetime, xr.gross_sales, xr.total_discounts, xr.net_sales, xr.vatable_sales, xr.vat_amount, xr.vat_exempt_sales, xr.cash_sales, xr.card_sales, xr.ewallet_sales, xr.total_transactions, xr.void_count, xr.void_amount, xr.generated_at FROM x_readings xr JOIN stores st ON st.id = xr.store_id LEFT JOIN users u ON u.id = xr.cashier_user_id WHERE xr.store_id = ? AND xr.id = ? LIMIT 1', [(int) $x['store_id'], (int) $x['entry_id']]);
        } else {
            $row = $this->row('SELECT zr.id, st.name AS store_name, st.address AS store_address, st.tin AS store_tin, st.phone AS store_phone, NULLIF(TRIM(COALESCE(u.username, u.name)), "") AS cashier_name, zr.business_date, zr.from_datetime, zr.to_datetime, zr.gross_sales, zr.total_discounts, zr.net_sales, zr.vatable_sales, zr.vat_amount, zr.vat_exempt_sales, zr.cash_sales, zr.card_sales, zr.ewallet_sales, zr.total_transactions, zr.void_count, zr.void_amount, zr.generated_at FROM z_readings zr JOIN stores st ON st.id = zr.store_id LEFT JOIN users u ON u.id = zr.generated_by WHERE zr.store_id = ? AND zr.id = ? LIMIT 1', [(int) $x['store_id'], (int) $x['entry_id']]);
        }
        return $row ? ['entry_type' => $x['entry_type'], 'entry_id' => (int) $x['entry_id'], ...$row] : null;
    }

    private function maintenanceZapRecordsKeepOneAdmin(): array
    {
        return DB::transaction(function () {
            $storeId = $this->defaultStoreId();
            $admin = DB::table('users')->where('role', 'admin')->orderBy('id')->first() ?: DB::table('users')->orderBy('id')->first();
            $adminId = $admin ? (int) $admin->id : $this->usersCreate(['payload' => ['store_id' => $storeId, 'name' => 'Administrator', 'username' => 'admin', 'password_hash' => 'admin1234', 'role' => 'admin', 'is_active' => 1]]);
            foreach (['z_readings', 'x_readings', 'tender_declarations', 'sale_items', 'sales', 'incoming', 'outgoing_items', 'stock_movements', 'customers', 'items', 'categories', 'sequences'] as $table) {
                DB::table($table)->delete();
            }
            DB::table('users')->where('id', '<>', $adminId)->delete();
            DB::table('users')->where('id', $adminId)->update(['store_id' => $storeId, 'name' => 'Administrator', 'username' => 'admin', 'email' => null, 'password_hash' => $this->hashPasswordValue('admin1234'), 'role' => 'admin', 'is_active' => 1, 'updated_at' => now()]);
            DB::table('sequences')->insert(['store_id' => $storeId, 'next_receipt_no' => 1, 'updated_at' => now()]);
            return ['admin_user_id' => $adminId, 'store_id' => $storeId, 'username' => 'admin', 'password' => 'admin1234'];
        });
    }
}
