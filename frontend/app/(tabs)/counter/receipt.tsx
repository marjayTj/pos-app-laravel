import ReceiptDetail, { type ReceiptDetailData } from '@/components/receipts/ReceiptDetail';
import { SalesRepo, StoresRepo, getDb } from '@/db';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const CounterReceiptScreen = () => {
  const router = useRouter();
  const { saleId } = useLocalSearchParams<{ saleId?: string | string[] }>();
  const rawSaleId = Array.isArray(saleId) ? saleId[0] : saleId;
  const parsedSaleId = Number.parseInt(rawSaleId ?? '', 10);

  const [isLoading, setIsLoading] = useState(true);
  const [receipt, setReceipt] = useState<ReceiptDetailData | null>(null);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);

    (async () => {
      const db = await getDb();
      const storeId = await StoresRepo.getDefaultId(db);

      let targetSaleId = parsedSaleId;
      if (!Number.isFinite(targetSaleId) || targetSaleId <= 0) {
        const latest = await SalesRepo.listReceipts(db, { storeId, limit: 1 });
        targetSaleId = latest[0]?.id ?? 0;
      }
      if (!targetSaleId) {
        if (!cancelled) {
          setReceipt(null);
          setIsLoading(false);
        }
        return;
      }

      const detail = await SalesRepo.getReceiptDetail(db, targetSaleId, storeId);
      if (cancelled) return;

      if (!detail) {
        setReceipt(null);
        setIsLoading(false);
        return;
      }

      setReceipt({
        saleId: detail.sale.id,
        receiptNo: detail.sale.receipt_no,
        status: detail.sale.status,
        soldAt: detail.sale.sold_at,
        subtotal: Number(detail.sale.subtotal ?? 0),
        discountType: detail.sale.discount_type,
        discountValue: detail.sale.discount_value,
        discountAmount: Number(detail.sale.discount_amount ?? 0),
        netTotal: Number(detail.sale.net_total ?? 0),
        amountTendered: Number(detail.sale.amount_tendered ?? 0),
        changeAmount: Number(detail.sale.change_amount ?? 0),
        vatableSales: Number(detail.sale.vatable_sales ?? 0),
        vatAmount: Number(detail.sale.vat_amount ?? 0),
        vatExemptSales: Number(detail.sale.vat_exempt_sales ?? 0),
        paymentMethod: detail.sale.payment_method,
        storeName: detail.sale.store_name ?? 'Store',
        storeAddress: detail.sale.store_address ?? 'N/A',
        storeTin: detail.sale.store_tin ?? 'N/A',
        storePhone: detail.sale.store_phone ?? 'N/A',
        customerName: detail.sale.customer_name ?? 'Walk-in Customer',
        customerAddress: detail.sale.customer_address ?? 'N/A',
        customerTin: detail.sale.customer_tin ?? 'N/A',
        customerBusinessStyle: detail.sale.customer_business_style ?? 'N/A',
        cashierName: detail.sale.cashier_name ?? 'N/A',
        items: detail.items.map((item) => ({
          id: item.id,
          itemName: item.item_name,
          itemBarcode: item.item_barcode,
          qty: Number(item.qty),
          unitPrice: Number(item.unit_price),
          lineTotal: Number(item.net_sales),
        })),
      });
      setIsLoading(false);
    })().catch((error) => {
      console.error(error);
      if (!cancelled) {
        setIsLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [parsedSaleId]);

  return (
    <SafeAreaView className="flex-1">
      <View className="flex-1 bg-white">
        <ReceiptDetail onBack={() => router.back()} receipt={receipt} isLoading={isLoading} />
      </View>
    </SafeAreaView>
  );
};

export default CounterReceiptScreen;
