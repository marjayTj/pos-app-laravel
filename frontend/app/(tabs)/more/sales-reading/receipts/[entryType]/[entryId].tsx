import {
  ReadingsRepo,
  StoresRepo,
  type SalesReadingReceiptDetail,
  type SalesReadingReceiptType,
  getDb,
} from '@/db';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const isEntryType = (value: string): value is SalesReadingReceiptType =>
  value === 'tender' || value === 'x_reading' || value === 'z_reading';

const typeLabel = (entryType: SalesReadingReceiptType) => {
  if (entryType === 'tender') return 'Tender Declaration';
  if (entryType === 'x_reading') return 'X-Reading';
  return 'Z-Reading';
};

const receiptTitle = (entryType: SalesReadingReceiptType) => typeLabel(entryType).toUpperCase();

const typeCode = (entryType: SalesReadingReceiptType) => {
  if (entryType === 'tender') return 'TD';
  if (entryType === 'x_reading') return 'XR';
  return 'ZR';
};

const formatMoney = (value: number) => `P${value.toFixed(2)}`;
const formatDateTime = (value: string | null) => {
  if (!value) return 'N/A';
  return new Date(value).toLocaleString('en-PH', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
};

const row = (label: string, value: string) => (
  <View className="mt-1 flex-row justify-between">
    <Text className="text-xs text-gray-700">{label}</Text>
    <Text className="text-xs text-gray-900">{value}</Text>
  </View>
);

const SalesReadingReceiptDetailScreen = () => {
  const router = useRouter();
  const { entryType, entryId } = useLocalSearchParams<{ entryType?: string; entryId?: string }>();
  const rawEntryType = Array.isArray(entryType) ? entryType[0] : entryType;
  const rawEntryId = Array.isArray(entryId) ? entryId[0] : entryId;
  const parsedId = Number.parseInt(rawEntryId ?? '', 10);
  const validType: SalesReadingReceiptType | null = isEntryType(rawEntryType ?? '')
    ? rawEntryType
    : null;

  const [isLoading, setIsLoading] = useState(true);
  const [detail, setDetail] = useState<SalesReadingReceiptDetail | null>(null);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);

    (async () => {
      if (!validType || !Number.isFinite(parsedId) || parsedId <= 0) {
        if (!cancelled) {
          setDetail(null);
          setIsLoading(false);
        }
        return;
      }

      const db = await getDb();
      const storeId = await StoresRepo.getDefaultId(db);
      const receipt = await ReadingsRepo.getSalesReadingReceiptDetail(db, {
        store_id: storeId,
        entry_type: validType,
        entry_id: parsedId,
      });
      if (cancelled) return;
      setDetail(receipt);
      setIsLoading(false);
    })().catch((error) => {
      console.error(error);
      if (!cancelled) {
        setDetail(null);
        setIsLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [parsedId, validType]);

  const reference = useMemo(() => {
    if (!detail) return 'N/A';
    return `${typeCode(detail.entry_type)}-${detail.entry_id}`;
  }, [detail]);

  return (
    <SafeAreaView className="flex-1 bg-white">
      <View className="flex-row items-center justify-between border-b border-gray-200 px-4 py-3">
        <Pressable
          onPress={() => router.push('/(tabs)/more')}
          className="h-8 w-8 items-center justify-center"
        >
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

      {!isLoading && !detail ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-sm text-gray-500">Sales reading receipt not found.</Text>
        </View>
      ) : null}

      {!isLoading && detail ? (
        <ScrollView contentContainerClassName="px-6 py-4">
          <View className="rounded-xl border border-gray-200 bg-white px-4 py-4">
            <Text className="text-center font-poppins-semibold text-lg text-gray-900">
              {detail.store_name}
            </Text>
            <Text className="mt-1 text-center text-xs text-gray-500">
              {detail.store_address ?? 'N/A'}
            </Text>
            <Text className="text-center text-xs text-gray-500">{`VAT REG TIN: ${detail.store_tin ?? 'N/A'}`}</Text>
            <Text className="text-center text-xs text-gray-500">{`Tel: ${detail.store_phone ?? 'N/A'}`}</Text>

            <Text className="mt-3 text-center text-base font-semibold">
              {receiptTitle(detail.entry_type)}
            </Text>
            <View className="my-3 border-b border-dashed border-gray-300" />

            {row('Reference', reference)}
            {row('Type', typeLabel(detail.entry_type))}
            {row('User', detail.cashier_name ?? 'Unknown')}
            {row(
              'Generated At',
              formatDateTime(
                detail.entry_type === 'tender'
                  ? detail.created_at
                  : detail.entry_type === 'x_reading'
                    ? detail.generated_at
                    : detail.generated_at,
              ),
            )}

            {detail.entry_type === 'tender' ? (
              <>
                <View className="my-3 border-b border-dashed border-gray-300" />
                {row('Shift Started', formatDateTime(detail.shift_started_at))}
                {row('Shift Ended', formatDateTime(detail.shift_ended_at))}
                {row('Opening Cash', formatMoney(detail.opening_cash))}
                {row('Expected Total', formatMoney(detail.expected_cash))}
                {row('Expected Card', formatMoney(detail.expected_card))}
                {row('Expected E-Wallet', formatMoney(detail.expected_ewallet))}
                {row('Declared Cash', formatMoney(detail.declared_cash))}
                {row('Declared Card', formatMoney(detail.declared_card))}
                {row('Declared E-Wallet', formatMoney(detail.declared_ewallet))}
                {row('Variance', formatMoney(detail.variance))}
                {detail.notes ? row('Notes', detail.notes) : null}
              </>
            ) : null}

            {detail.entry_type === 'x_reading' ? (
              <>
                <View className="my-3 border-b border-dashed border-gray-300" />
                {row('From', formatDateTime(detail.from_datetime))}
                {row('To', formatDateTime(detail.to_datetime))}
                {row('Gross Sales', formatMoney(detail.gross_sales))}
                {row('Discounts', formatMoney(detail.total_discounts))}
                {row('Net Sales', formatMoney(detail.net_sales))}
                {row('Vatable Sales', formatMoney(detail.vatable_sales))}
                {row('VAT Amount', formatMoney(detail.vat_amount))}
                {row('VAT Exempt', formatMoney(detail.vat_exempt_sales))}
                {row('Cash Sales', formatMoney(detail.cash_sales))}
                {row('Card Sales', formatMoney(detail.card_sales))}
                {row('E-Wallet Sales', formatMoney(detail.ewallet_sales))}
                {row('Transactions', String(detail.total_transactions))}
                {row('Void Count', String(detail.void_count))}
                {row('Void Amount', formatMoney(detail.void_amount))}
              </>
            ) : null}

            {detail.entry_type === 'z_reading' ? (
              <>
                <View className="my-3 border-b border-dashed border-gray-300" />
                {row('Business Date', detail.business_date)}
                {row('From', formatDateTime(detail.from_datetime))}
                {row('To', formatDateTime(detail.to_datetime))}
                {row('Gross Sales', formatMoney(detail.gross_sales))}
                {row('Discounts', formatMoney(detail.total_discounts))}
                {row('Net Sales', formatMoney(detail.net_sales))}
                {row('Vatable Sales', formatMoney(detail.vatable_sales))}
                {row('VAT Amount', formatMoney(detail.vat_amount))}
                {row('VAT Exempt', formatMoney(detail.vat_exempt_sales))}
                {row('Cash Sales', formatMoney(detail.cash_sales))}
                {row('Card Sales', formatMoney(detail.card_sales))}
                {row('E-Wallet Sales', formatMoney(detail.ewallet_sales))}
                {row('Transactions', String(detail.total_transactions))}
                {row('Void Count', String(detail.void_count))}
                {row('Void Amount', formatMoney(detail.void_amount))}
              </>
            ) : null}
          </View>
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
};

export default SalesReadingReceiptDetailScreen;
