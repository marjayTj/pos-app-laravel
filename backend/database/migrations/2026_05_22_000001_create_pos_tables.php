<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stores', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->text('address')->nullable();
            $table->string('tin')->nullable();
            $table->string('phone')->nullable();
            $table->decimal('vat_rate', 8, 2)->default(0);
            $table->timestamp('created_at')->useCurrent();
            $table->timestamp('updated_at')->nullable();
        });

        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained('stores');
            $table->string('name');
            $table->string('username');
            $table->string('email')->nullable();
            $table->string('password_hash');
            $table->string('role');
            $table->boolean('is_active')->default(true);
            $table->timestamp('created_at')->useCurrent();
            $table->timestamp('updated_at')->nullable();
            $table->unique(['store_id', 'username'], 'uq_users_username_per_store');
            $table->index('store_id');
        });

        Schema::create('api_tokens', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('token_hash', 64)->unique();
            $table->timestamp('created_at')->useCurrent();
            $table->timestamp('last_used_at')->nullable();
        });

        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained('stores');
            $table->string('name');
            $table->boolean('is_active')->default(true);
            $table->timestamp('created_at')->useCurrent();
            $table->timestamp('updated_at')->nullable();
            $table->unique(['store_id', 'name'], 'uq_category_name_per_store');
            $table->index('store_id');
        });

        Schema::create('items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained('stores');
            $table->foreignId('category_id')->constrained('categories');
            $table->string('name');
            $table->string('barcode')->nullable();
            $table->text('image_uri')->nullable();
            $table->string('sell_by');
            $table->string('fraction_unit')->nullable();
            $table->decimal('selling_price', 12, 2)->default(0);
            $table->decimal('cost_price', 12, 2)->default(0);
            $table->decimal('stock_qty', 12, 3)->default(0);
            $table->decimal('min_stock', 12, 3)->nullable();
            $table->decimal('max_stock', 12, 3)->nullable();
            $table->date('expiration_date')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamp('created_at')->useCurrent();
            $table->timestamp('updated_at')->nullable();
            $table->unique(['store_id', 'name'], 'uq_item_name_per_store');
            $table->index('store_id');
            $table->index('category_id');
        });

        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained('stores');
            $table->string('customer_name');
            $table->text('address')->nullable();
            $table->string('tin')->nullable();
            $table->string('business_style')->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->timestamp('updated_at')->nullable();
        });

        Schema::create('sequences', function (Blueprint $table) {
            $table->unsignedBigInteger('store_id')->primary();
            $table->unsignedBigInteger('next_receipt_no')->default(1);
            $table->timestamp('updated_at')->useCurrent();
            $table->foreign('store_id')->references('id')->on('stores');
        });

        Schema::create('app_settings', function (Blueprint $table) {
            $table->string('key')->primary();
            $table->text('value');
            $table->timestamp('updated_at')->useCurrent();
        });

        Schema::create('sales', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained('stores');
            $table->string('receipt_no');
            $table->foreignId('customer_id')->nullable()->constrained('customers');
            $table->foreignId('cashier_user_id')->constrained('users');
            $table->string('status')->default('completed');
            $table->decimal('subtotal', 12, 2)->default(0);
            $table->string('discount_type')->nullable();
            $table->decimal('discount_value', 12, 2)->nullable()->default(0);
            $table->decimal('discount_amount', 12, 2)->default(0);
            $table->decimal('net_total', 12, 2)->default(0);
            $table->string('payment_method');
            $table->string('payment_reference')->nullable();
            $table->decimal('amount_tendered', 12, 2)->nullable()->default(0);
            $table->decimal('change_amount', 12, 2)->nullable()->default(0);
            $table->decimal('vatable_sales', 12, 2)->default(0);
            $table->decimal('vat_amount', 12, 2)->default(0);
            $table->decimal('vat_exempt_sales', 12, 2)->default(0);
            $table->dateTime('sold_at')->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->unique(['store_id', 'receipt_no'], 'uq_receipt_per_store');
            $table->index('store_id');
            $table->index('cashier_user_id');
        });

        Schema::create('sale_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_id')->constrained('sales');
            $table->foreignId('item_id')->constrained('items');
            $table->string('item_name');
            $table->string('item_barcode')->nullable();
            $table->decimal('qty', 12, 3)->default(0);
            $table->decimal('unit_price', 12, 2)->default(0);
            $table->decimal('gross_sales', 12, 2)->default(0);
            $table->decimal('discount', 12, 2)->default(0);
            $table->decimal('net_sales', 12, 2)->default(0);
            $table->decimal('cost_price', 12, 2)->default(0);
            $table->decimal('profit', 12, 2)->default(0);
            $table->timestamp('created_at')->useCurrent();
            $table->index('sale_id');
        });

        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained('stores');
            $table->foreignId('item_id')->constrained('items');
            $table->string('movement_type');
            $table->decimal('qty_before', 12, 3)->default(0);
            $table->decimal('qty_change', 12, 3)->default(0);
            $table->decimal('qty_after', 12, 3)->default(0);
            $table->string('reference_type')->nullable();
            $table->unsignedBigInteger('reference_id')->nullable();
            $table->foreignId('created_by')->constrained('users');
            $table->timestamp('created_at')->useCurrent();
            $table->index('item_id');
        });

        foreach (['incoming', 'outgoing_items'] as $name) {
            Schema::create($name, function (Blueprint $table) {
                $table->id();
                $table->foreignId('store_id')->constrained('stores');
                $table->string('id_number')->nullable();
                $table->string('purpose');
                $table->text('remarks')->nullable();
                $table->foreignId('item_id')->constrained('items');
                $table->decimal('qty', 12, 3);
                $table->decimal('cost', 12, 2);
                $table->decimal('selling_price', 12, 2);
                $table->foreignId('created_by')->constrained('users');
                $table->timestamp('created_at')->useCurrent();
                $table->timestamp('updated_at')->useCurrent();
                $table->index('store_id');
                $table->index('item_id');
            });
        }

        Schema::create('tender_declarations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained('stores');
            $table->foreignId('cashier_user_id')->constrained('users');
            $table->dateTime('shift_started_at');
            $table->dateTime('shift_ended_at')->nullable();
            $table->decimal('opening_cash', 12, 2)->default(0);
            $table->decimal('expected_cash', 12, 2)->default(0);
            $table->decimal('expected_card', 12, 2)->default(0);
            $table->decimal('expected_ewallet', 12, 2)->default(0);
            $table->decimal('declared_cash', 12, 2)->default(0);
            $table->decimal('declared_card', 12, 2)->default(0);
            $table->decimal('declared_ewallet', 12, 2)->default(0);
            $table->decimal('variance', 12, 2)->default(0);
            $table->text('notes')->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->timestamp('updated_at')->nullable();
            $table->index(['store_id', 'cashier_user_id'], 'idx_tender_store_cashier');
        });

        Schema::create('x_readings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained('stores');
            $table->foreignId('cashier_user_id')->constrained('users');
            $table->dateTime('from_datetime');
            $table->dateTime('to_datetime');
            $this->readingColumns($table);
            $table->timestamp('generated_at')->useCurrent();
            $table->index(['store_id', 'from_datetime', 'to_datetime'], 'idx_xread_store_range');
        });

        Schema::create('z_readings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained('stores');
            $table->foreignId('generated_by')->constrained('users');
            $table->date('business_date');
            $table->dateTime('from_datetime');
            $table->dateTime('to_datetime');
            $this->readingColumns($table);
            $table->foreignId('tender_declaration_id')->nullable()->constrained('tender_declarations');
            $table->timestamp('generated_at')->useCurrent();
            $table->unique(['store_id', 'business_date'], 'uq_zread_store_date');
            $table->index(['store_id', 'business_date'], 'idx_zread_store_date');
        });
    }

    public function down(): void
    {
        foreach ([
            'z_readings', 'x_readings', 'tender_declarations', 'outgoing_items', 'incoming',
            'stock_movements', 'sale_items', 'sales', 'app_settings', 'sequences', 'customers',
            'items', 'categories', 'api_tokens', 'users', 'stores',
        ] as $table) {
            Schema::dropIfExists($table);
        }
    }

    private function readingColumns(Blueprint $table): void
    {
        $table->decimal('gross_sales', 12, 2)->default(0);
        $table->decimal('total_discounts', 12, 2)->default(0);
        $table->decimal('net_sales', 12, 2)->default(0);
        $table->decimal('vatable_sales', 12, 2)->default(0);
        $table->decimal('vat_amount', 12, 2)->default(0);
        $table->decimal('vat_exempt_sales', 12, 2)->default(0);
        $table->decimal('cash_sales', 12, 2)->default(0);
        $table->decimal('card_sales', 12, 2)->default(0);
        $table->decimal('ewallet_sales', 12, 2)->default(0);
        $table->unsignedInteger('total_transactions')->default(0);
        $table->unsignedInteger('void_count')->default(0);
        $table->decimal('void_amount', 12, 2)->default(0);
    }
};

