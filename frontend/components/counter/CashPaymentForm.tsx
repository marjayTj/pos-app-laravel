import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Text, TextInput, TouchableOpacity, View } from 'react-native';
import {
  AppSettingsRepo,
  CustomersRepo,
  ReadingsRepo,
  SalesRepo,
  StoresRepo,
  UsersRepo,
  getDb,
  type PaymentMethod,
} from '@/db';
import { useAuth } from '@/context/auth';
import { type CounterItem, type Discount, useCounterOrder } from './CounterOrderContext';

const computeDiscountAmount = (lineTotal: number, lineDiscount?: Discount | null) => {
  if (!lineDiscount) return 0;
  const raw =
    lineDiscount.type === 'percent'
      ? lineTotal * (Number(lineDiscount.value ?? 0) / 100)
      : Number(lineDiscount.value ?? 0);
  return Math.min(Math.max(raw, 0), lineTotal);
};

const computeLineDiscounts = (items: CounterItem[], orderDiscountAmount: number) => {
  const eligibleIndices: number[] = [];
  let eligibleSubtotal = 0;

  for (let index = 0; index < items.length; index += 1) {
    const line = items[index];
    if (line.discount) continue;
    const gross = line.price * line.qty;
    if (gross <= 0) continue;
    eligibleIndices.push(index);
    eligibleSubtotal += gross;
  }

  const result = items.map((item) => ({
    lineDiscount: computeDiscountAmount(item.price * item.qty, item.discount ?? null),
    orderShare: 0,
  }));

  if (eligibleIndices.length === 0 || eligibleSubtotal <= 0 || orderDiscountAmount <= 0) {
    return result;
  }

  let remaining = orderDiscountAmount;
  for (let i = 0; i < eligibleIndices.length; i += 1) {
    const index = eligibleIndices[i];
    const item = items[index];
    const gross = item.price * item.qty;
    const isLast = i === eligibleIndices.length - 1;
    const rawShare = isLast ? remaining : orderDiscountAmount * (gross / eligibleSubtotal);
    const boundedShare = Math.min(Math.max(rawShare, 0), remaining, gross);
    result[index].orderShare = boundedShare;
    remaining -= boundedShare;
  }

  return result;
};

const CashPaymentForm = () => {
  const {
    netTotal,
    cashInput,
    setCashInput,
    change,
    items,
    discount,
    orderDiscountAmount,
    totalDiscount,
    paymentMethod,
    client,
  } = useCounterOrder();
  const { user } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();

  const total = netTotal ?? 0;
  const cashValue = Number(cashInput) || 0;
  const cashInsufficient = cashValue <= 0 || cashValue < total;
  const formatNumber = (value: number) => `P${value.toFixed(2)}`;
  const changeText = cashInsufficient ? 'Insufficient Payment' : formatNumber(change);

  const mapPaymentMethod = (value: string): PaymentMethod => {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'debit card') return 'debit_card';
    if (normalized === 'credit card') return 'credit_card';
    if (normalized === 'e-wallet') return 'e_wallet';
    return 'cash';
  };

  const handleReceived = () => {
    if (cashInsufficient || isSubmitting || items.length === 0) return;

    setIsSubmitting(true);
    (async () => {
      const db = await getDb();
      const storeId = await StoresRepo.getDefaultId(db);
      const cashierId =
        user?.id && Number(user.id) > 0
          ? Number(user.id)
          : await UsersRepo.getDefaultCashierId(db, storeId);
      const businessDate = await AppSettingsRepo.getBusinessDate(db);
      const hasTender = await ReadingsRepo.hasCashierTenderDeclarationOnBusinessDate(db, {
        store_id: storeId,
        cashier_user_id: cashierId,
        business_date: businessDate,
      });
      const hasXReading = await ReadingsRepo.hasCashierXReadingOnBusinessDate(db, {
        store_id: storeId,
        cashier_user_id: cashierId,
        business_date: businessDate,
      });
      if (hasTender || hasXReading) {
        Alert.alert(
          'Transaction Locked',
          'You already saved Tender Declaration or X-Reading for this business date.',
        );
        return;
      }
      const now = new Date();
      const soldAt = `${businessDate} ${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes(),
      ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      const customerId = await CustomersRepo.upsertByIdentity(db, {
        store_id: storeId,
        customer_name: client.customerName,
        address: client.address,
        tin: client.tin,
        business_style: client.businessStyle,
      });

      const safeDiscount = Math.max(totalDiscount, 0);
      const vatableSales = total > 0 ? total / 1.12 : 0;
      const vatAmount = vatableSales * 0.12;
      const payment = mapPaymentMethod(paymentMethod);
      const lineDiscounts = computeLineDiscounts(items, orderDiscountAmount);
      const hasOrderDiscount = discount.value > 0 && orderDiscountAmount > 0;

      const sale = await SalesRepo.completeSale(db, {
        store_id: storeId,
        cashier_user_id: cashierId,
        customer_id: customerId,
        subtotal: items.reduce((sum, item) => sum + item.price * item.qty, 0),
        discount_type: hasOrderDiscount ? discount.type : null,
        discount_value: hasOrderDiscount ? discount.value : null,
        discount_amount: safeDiscount,
        net_total: total,
        payment_method: payment,
        amount_tendered: cashValue,
        change_amount: change,
        sold_at: soldAt,
        vatable_sales: vatableSales,
        vat_amount: vatAmount,
        vat_exempt_sales: 0,
        items: items.map((item, index) => {
          const gross = item.price * item.qty;
          const lineDiscount = lineDiscounts[index]?.lineDiscount ?? 0;
          const orderShare = lineDiscounts[index]?.orderShare ?? 0;
          const totalLineDiscount = Math.min(Math.max(lineDiscount + orderShare, 0), gross);
          const netSales = Math.max(gross - totalLineDiscount, 0);
          const costTotal = item.costPrice * item.qty;
          return {
            item_id: Number(item.id),
            item_name: item.name,
            item_barcode: item.barcode ?? null,
            qty: item.qty,
            unit_price: item.price,
            gross_sales: gross,
            discount: totalLineDiscount,
            net_sales: netSales,
            cost_price: item.costPrice,
            profit: netSales - costTotal,
          };
        }),
      });

      router.push({
        pathname: '/(tabs)/counter/received-payment',
        params: { saleId: String(sale.saleId) },
      });
    })()
      .catch(console.error)
      .finally(() => {
        setIsSubmitting(false);
      });
  };

  return (
    <View className="mt-4 flex-1 bg-white px-6 py-8">
      <Text className="text-center text-xs text-gray-500">Total</Text>
      <Text className="text-center font-poppins-semibold text-4xl text-gray-900">
        {formatNumber(total)}
      </Text>

      <View className="flex items-center justify-center">
        <Text className="mt-6 text-xs text-gray-500">Enter Payment</Text>
        <TextInput
          placeholder="Enter Amount"
          value={cashInput}
          onChangeText={setCashInput}
          keyboardType="numeric"
          autoFocus
          textAlign="center"
          className="mt-2 w-44 rounded-md bg-custom-gray-input px-4 py-4 text-lg"
        />
      </View>

      <Text className="mt-3 text-center text-sm text-gray-500">Change: {changeText}</Text>

      <TouchableOpacity
        disabled={cashInsufficient || isSubmitting}
        onPress={handleReceived}
        className={`mt-6 rounded-full py-3 ${
          cashInsufficient || isSubmitting ? 'bg-gray-300' : 'bg-custom-green'
        }`}
      >
        <Text className="text-center font-poppins-medium text-xs text-white">
          {isSubmitting ? 'PROCESSING...' : 'RECEIVED BY CASH'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

export default CashPaymentForm;
