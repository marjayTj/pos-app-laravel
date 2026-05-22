import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { PaymentMethod, SaleStatus } from '@/db';

type ReceiptLine = {
  id: number;
  itemName: string;
  itemBarcode?: string | null;
  qty: number;
  unitPrice: number;
  lineTotal: number;
};

export type ReceiptDetailData = {
  saleId: number;
  receiptNo: string;
  status: SaleStatus;
  soldAt: string | null;
  subtotal: number;
  discountType: 'amount' | 'percent' | null;
  discountValue: number | null;
  discountAmount: number;
  netTotal: number;
  amountTendered: number;
  changeAmount: number;
  vatableSales: number;
  vatAmount: number;
  vatExemptSales: number;
  paymentMethod: PaymentMethod;
  storeName: string;
  storeAddress: string;
  storeTin: string;
  storePhone: string;
  customerName: string;
  customerAddress: string;
  customerTin: string;
  customerBusinessStyle: string;
  cashierName: string;
  items: ReceiptLine[];
};

type Props = {
  onBack?: () => void;
  onReturn?: () => void;
  onVoid?: () => void;
  isVoiding?: boolean;
  receipt?: ReceiptDetailData | null;
  isLoading?: boolean;
};

const ReceiptDetail = ({
  onBack,
  onReturn,
  onVoid,
  isVoiding = false,
  receipt,
  isLoading = false,
}: Props) => {
  const formatMoney = (value: number) => `P${value.toFixed(2)}`;
  const paymentLabel = (method: PaymentMethod) => {
    if (method === 'debit_card') return 'Debit Card';
    if (method === 'credit_card') return 'Credit Card';
    if (method === 'e_wallet') return 'E-Wallet';
    return 'Cash';
  };

  const dateTimeText = receipt?.soldAt
    ? new Date(receipt.soldAt).toLocaleString('en-PH', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
    : 'N/A';

  const totalQty = receipt?.items.reduce((sum, item) => sum + item.qty, 0) ?? 0;
  const isVoided = receipt?.status === 'void';

  return (
    <View className="flex-1 bg-white">
      <View className="flex-row items-center justify-between border-b border-gray-200 px-4 py-3">
        <Pressable onPress={onBack} className="h-8 w-8 items-center justify-center rounded-full">
          <MaterialIcons name="arrow-back-ios" size={18} color="#6b7280" />
        </Pressable>
        <View className="flex-row items-center">
          <MaterialIcons name="print" size={18} color="#6b7280" />
          <MaterialIcons name="share" size={18} color="#6b7280" style={{ marginLeft: 10 }} />
          <MaterialIcons name="more-vert" size={18} color="#6b7280" style={{ marginLeft: 10 }} />
        </View>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <Text className="text-sm text-gray-500">Loading receipt...</Text>
        </View>
      ) : null}

      {!isLoading && !receipt ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-sm text-gray-500">Receipt not found.</Text>
        </View>
      ) : null}

      {!isLoading && receipt ? (
        <ScrollView contentContainerClassName="px-6 py-4">
          <View className="flex w-full flex-row-reverse gap-4">
            <Pressable
              onPress={onReturn}
              className="self-end rounded-full bg-custom-green px-4 py-2"
            >
              <Text className="font-poppins-medium text-xs text-white">Return</Text>
            </Pressable>
            <Pressable
              onPress={onVoid}
              disabled={!onVoid || isVoided || isVoiding}
              className={`self-end rounded-full px-4 py-2 ${
                !onVoid || isVoided || isVoiding ? 'bg-red-300' : 'bg-red-500'
              }`}
            >
              <Text className="text-center font-poppins-medium text-xs text-white">
                {isVoided ? 'Voided' : isVoiding ? 'Voiding...' : 'Void Transaction'}
              </Text>
            </Pressable>
          </View>

          <View className="mt-4 rounded-xl border border-gray-200 bg-white px-4 py-4">
            <Text className="text-center font-poppins-semibold text-lg text-gray-900">
              {receipt.storeName}
            </Text>
            <Text className="mt-1 text-center text-xs text-gray-500">{receipt.storeAddress}</Text>
            <Text className="text-center text-xs text-gray-500">
              VAT REG TIN: {receipt.storeTin}
            </Text>
            <Text className="text-center text-xs text-gray-500">Tel: {receipt.storePhone}</Text>

            <Text className="text-md mt-3 text-center font-semibold">INVOICE</Text>
            {isVoided ? (
              <View className="mt-2 items-center">
                <View className="rounded-md bg-red-100 px-2 py-1">
                  <Text className="text-[10px] font-semibold uppercase text-red-700">VOID</Text>
                </View>
              </View>
            ) : null}
            <View className="my-3 border-b border-dashed border-gray-300" />

            <View className="flex-row justify-between">
              <View>
                <Text className="text-[10px] uppercase text-gray-400">Invoice No.</Text>
                <Text className="text-xs text-gray-700">OR-{receipt.receiptNo}</Text>
              </View>
              <View className="items-end">
                <Text className="text-[10px] uppercase text-gray-400">Date / Time</Text>
                <Text className="text-xs text-gray-700">{dateTimeText}</Text>
              </View>
            </View>

            <View className="mt-3">
              <View className="flex-row justify-between">
                <Text className="text-[10px] uppercase text-gray-400">Customer</Text>
                <Text className="text-[10px] uppercase text-gray-400">Mode</Text>
              </View>
              <View className="mt-1 flex-row justify-between">
                <Text className="text-xs text-gray-700">{receipt.customerName}</Text>
                <Text className="text-xs text-gray-700">{paymentLabel(receipt.paymentMethod)}</Text>
              </View>
              <View className="mt-2 flex-row justify-between">
                <Text className="text-[10px] uppercase text-gray-400">Address</Text>
                <Text className="text-[10px] uppercase text-gray-400">Business Style</Text>
              </View>
              <View className="mt-1 flex-row justify-between">
                <Text className="text-xs text-gray-700">{receipt.customerAddress}</Text>
                <Text className="text-xs text-gray-700">{receipt.customerBusinessStyle}</Text>
              </View>
              <View className="mt-2 flex-row justify-between">
                <Text className="text-[10px] uppercase text-gray-400">TIN</Text>
                <Text className="text-[10px] uppercase text-gray-400">Items</Text>
              </View>
              <View className="mt-1 flex-row justify-between">
                <Text className="text-xs text-gray-700">{receipt.customerTin}</Text>
                <Text className="text-xs text-gray-700">{totalQty}</Text>
              </View>
            </View>

            <View className="my-3 border-b border-dashed border-gray-300" />

            <View>
              <View className="flex-row justify-between">
                <Text className="w-[45%] text-[10px] uppercase text-gray-400">Item</Text>
                <Text className="w-[15%] text-right text-[10px] uppercase text-gray-400">Qty</Text>
                <Text className="w-[20%] text-right text-[10px] uppercase text-gray-400">
                  Price
                </Text>
                <Text className="w-[20%] text-right text-[10px] uppercase text-gray-400">
                  Total
                </Text>
              </View>
              {receipt.items.length === 0 ? (
                <Text className="mt-2 text-center text-xs text-gray-400">No items</Text>
              ) : (
                receipt.items.map((item) => (
                  <View key={item.id} className="mt-2 flex-row justify-between">
                    <View className="w-[45%]">
                      <Text className="text-xs text-gray-700">{item.itemName}</Text>
                      {item.itemBarcode ? (
                        <Text className="text-[10px] text-gray-500">{item.itemBarcode}</Text>
                      ) : null}
                    </View>
                    <Text className="w-[15%] text-right text-xs text-gray-700">{item.qty}</Text>
                    <Text className="w-[20%] text-right text-xs text-gray-700">
                      {formatMoney(item.unitPrice)}
                    </Text>
                    <Text className="w-[20%] text-right text-xs text-gray-700">
                      {formatMoney(item.lineTotal)}
                    </Text>
                  </View>
                ))
              )}
            </View>

            <View className="my-3 border-b border-dashed border-gray-300" />

            <View>
              <View className="flex-row justify-between">
                <Text className="text-xs text-gray-700">Subtotal</Text>
                <Text className="text-xs text-gray-700">{formatMoney(receipt.subtotal)}</Text>
              </View>
              <View className="mt-1 flex-row justify-between">
                <Text className="text-xs text-gray-700">
                  {receipt.discountType === 'percent'
                    ? `Discount (${receipt.discountValue ?? 0}%)`
                    : 'Discount'}
                </Text>
                <Text className="text-xs text-gray-700">
                  -{formatMoney(receipt.discountAmount)}
                </Text>
              </View>
              <View className="mt-1 flex-row justify-between">
                <Text className="text-xs text-gray-700">Total Amount Due</Text>
                <Text className="text-xs text-gray-900">{formatMoney(receipt.netTotal)}</Text>
              </View>
              <View className="mt-2 flex-row justify-between">
                <Text className="text-xs text-gray-700">Amount Tendered</Text>
                <Text className="text-xs text-gray-700">{formatMoney(receipt.amountTendered)}</Text>
              </View>
              <View className="mt-1 flex-row justify-between">
                <Text className="text-xs text-gray-700">Change</Text>
                <Text className="text-xs text-gray-700">{formatMoney(receipt.changeAmount)}</Text>
              </View>
            </View>

            <View className="my-3 border-b border-dashed border-gray-300" />

            <View>
              <View className="flex-row justify-between">
                <Text className="text-xs text-gray-700">Vatable Sales</Text>
                <Text className="text-xs text-gray-700">{formatMoney(receipt.vatableSales)}</Text>
              </View>
              <View className="mt-1 flex-row justify-between">
                <Text className="text-xs text-gray-700">VAT (12%)</Text>
                <Text className="text-xs text-gray-700">{formatMoney(receipt.vatAmount)}</Text>
              </View>
              <View className="mt-1 flex-row justify-between">
                <Text className="text-xs text-gray-700">VAT-Exempt Sales</Text>
                <Text className="text-xs text-gray-700">{formatMoney(receipt.vatExemptSales)}</Text>
              </View>
            </View>

            <View className="mt-4 items-center">
              <Text className="text-[10px] text-gray-400">{`Sold by: ${receipt.cashierName}`}</Text>
              <Text className="text-[10px] text-gray-400">
                This serves as your official receipt
              </Text>
            </View>
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
};

export default ReceiptDetail;
