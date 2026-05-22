import HeaderName from '@/components/header/HeaderName';
import { ItemsRepo, StoresRepo, getDb } from '@/db';
import { useFocusEffect } from '@react-navigation/native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type ReportType = 'low-stocks' | 'over-stocks' | 'expiry-tracking';

type StockAlertRow = {
  id: number;
  name: string;
  barcode: string | null;
  stock_qty: number;
  min_stock: number | null;
  max_stock: number | null;
  category_name: string;
  expiration_date: string | null;
};

type ExpiryRow = {
  id: number;
  name: string;
  barcode: string | null;
  stock_qty: number;
  expiration_date: string | null;
  category_name: string;
  min_stock: number | null;
  max_stock: number | null;
};

const REPORT_TYPES: ReportType[] = ['low-stocks', 'over-stocks', 'expiry-tracking'];

const reportLabels: Record<ReportType, string> = {
  'low-stocks': 'Low Stocks Report',
  'over-stocks': 'Over Stocks Report',
  'expiry-tracking': 'Expiry Date Tracking',
};

const normalizeReportType = (value: string | string[] | undefined): ReportType => {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === 'over-stocks') return 'over-stocks';
  if (raw === 'expiry-tracking') return 'expiry-tracking';
  return 'low-stocks';
};

const formatStockValue = (value: number | null) => {
  if (value == null) return '-';
  return Number(value).toString();
};

const getExpiryMeta = (expirationDate: string | null) => {
  if (!expirationDate) {
    return { label: 'No expiry date', className: 'text-gray-500', daysLeft: Number.NaN };
  }

  const target = new Date(`${expirationDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) {
    return { label: 'Invalid date', className: 'text-gray-500', daysLeft: Number.NaN };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const daysLeft = Math.ceil((target.getTime() - today.getTime()) / 86400000);

  if (daysLeft < 0) {
    return {
      label: `Expired ${Math.abs(daysLeft)} day(s) ago`,
      className: 'text-red-600',
      daysLeft,
    };
  }
  if (daysLeft === 0) {
    return { label: 'Expires today', className: 'text-orange-600', daysLeft };
  }
  if (daysLeft <= 30) {
    return { label: `Expiring in ${daysLeft} day(s)`, className: 'text-orange-600', daysLeft };
  }

  return { label: `${daysLeft} day(s) left`, className: 'text-green-700', daysLeft };
};

const InventoryReportScreen = () => {
  const router = useRouter();
  const { reportType } = useLocalSearchParams<{ reportType?: string | string[] }>();
  const activeReportType = useMemo(() => normalizeReportType(reportType), [reportType]);

  const [stockRows, setStockRows] = useState<StockAlertRow[]>([]);
  const [expiryRows, setExpiryRows] = useState<ExpiryRow[]>([]);
  const [summary, setSummary] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setIsLoading(true);
    const db = await getDb();
    const storeId = await StoresRepo.getDefaultId(db);

    if (activeReportType === 'low-stocks') {
      const rows = (await ItemsRepo.listLowStocks(db, storeId)) as StockAlertRow[];
      setStockRows(rows);
      setExpiryRows([]);
      setSummary(`Low stock items: ${rows.length}`);
      setIsLoading(false);
      return;
    }

    if (activeReportType === 'over-stocks') {
      const rows = (await ItemsRepo.listOverStocks(db, storeId)) as StockAlertRow[];
      setStockRows(rows);
      setExpiryRows([]);
      setSummary(`Over stock items: ${rows.length}`);
      setIsLoading(false);
      return;
    }

    const rows = (await ItemsRepo.listExpiryTracking(db, storeId)) as ExpiryRow[];
    const expiredCount = rows.filter(
      (row) => getExpiryMeta(row.expiration_date).daysLeft < 0,
    ).length;
    const soonCount = rows.filter((row) => {
      const daysLeft = getExpiryMeta(row.expiration_date).daysLeft;
      return Number.isFinite(daysLeft) && daysLeft >= 0 && daysLeft <= 30;
    }).length;

    setStockRows([]);
    setExpiryRows(rows);
    setSummary(
      `With expiry date: ${rows.length} | Expired: ${expiredCount} | <=30 days: ${soonCount}`,
    );
    setIsLoading(false);
  }, [activeReportType]);

  useFocusEffect(
    useCallback(() => {
      loadReport().catch(console.error);
    }, [loadReport]),
  );

  const goToReport = (type: ReportType) => {
    router.replace(`/(tabs)/more/reports/${type}` as Href);
  };

  return (
    <SafeAreaView className="flex-1 bg-custom-gray-input">
      <HeaderName
        title={reportLabels[activeReportType]}
        onBack={() => router.push('/(tabs)/more')}
      />

      <ScrollView className="flex-1 px-4 py-3" contentContainerClassName="pb-10">
        <View className="mb-3 flex-row flex-wrap gap-2">
          {REPORT_TYPES.map((type) => {
            const isActive = type === activeReportType;
            return (
              <Pressable
                key={type}
                onPress={() => goToReport(type)}
                className={`rounded-full border px-3 py-1.5 ${
                  isActive ? 'border-custom-green bg-custom-green' : 'border-gray-300 bg-white'
                }`}
              >
                <Text className={`text-xs ${isActive ? 'text-white' : 'text-gray-700'}`}>
                  {reportLabels[type]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View className="mb-3 rounded-xl border border-gray-200 bg-white p-3">
          <Text className="text-xs font-semibold uppercase text-gray-500">Summary</Text>
          <Text className="mt-1 text-[12px] text-gray-800">{summary || '-'}</Text>
        </View>

        {isLoading ? (
          <View className="rounded-xl border border-gray-200 bg-white p-3">
            <Text className="text-xs text-gray-500">Loading report...</Text>
          </View>
        ) : null}

        {!isLoading && activeReportType !== 'expiry-tracking' ? (
          <View className="gap-2">
            {stockRows.map((row) => (
              <View
                key={`${activeReportType}-${row.id}`}
                className="rounded-xl border border-gray-200 bg-white p-3"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm font-semibold text-gray-900">{row.name}</Text>
                  <Text className="text-[11px] text-gray-500">{row.category_name}</Text>
                </View>
                {row.barcode ? (
                  <Text className="mt-1 text-[11px] text-gray-600">{`Barcode: ${row.barcode}`}</Text>
                ) : null}
                <Text className="mt-1 text-[12px] text-gray-700">
                  {`Stock: ${Number(row.stock_qty)} | Min: ${formatStockValue(row.min_stock)} | Max: ${formatStockValue(row.max_stock)}`}
                </Text>
                {row.expiration_date ? (
                  <Text className="mt-1 text-[11px] text-gray-500">{`Expiry: ${row.expiration_date}`}</Text>
                ) : null}
              </View>
            ))}
            {stockRows.length === 0 ? (
              <View className="rounded-xl border border-gray-200 bg-white p-3">
                <Text className="text-xs text-gray-500">No items found for this report.</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {!isLoading && activeReportType === 'expiry-tracking' ? (
          <View className="gap-2">
            {expiryRows.map((row) => {
              const expiryMeta = getExpiryMeta(row.expiration_date);
              return (
                <View
                  key={`expiry-${row.id}`}
                  className="rounded-xl border border-gray-200 bg-white p-3"
                >
                  <View className="flex-row items-center justify-between">
                    <Text className="text-sm font-semibold text-gray-900">{row.name}</Text>
                    <Text className="text-[11px] text-gray-500">{row.category_name}</Text>
                  </View>
                  {row.barcode ? (
                    <Text className="mt-1 text-[11px] text-gray-600">{`Barcode: ${row.barcode}`}</Text>
                  ) : null}
                  <Text className="mt-1 text-[12px] text-gray-700">{`Stock: ${Number(row.stock_qty)}`}</Text>
                  <Text className="mt-1 text-[12px] text-gray-700">
                    {`Expiry Date: ${row.expiration_date ?? 'N/A'}`}
                  </Text>
                  <Text className={`mt-1 text-[11px] ${expiryMeta.className}`}>
                    {expiryMeta.label}
                  </Text>
                  <Text className="mt-1 text-[11px] text-gray-500">
                    {`Min/Max: ${formatStockValue(row.min_stock)} / ${formatStockValue(row.max_stock)}`}
                  </Text>
                </View>
              );
            })}
            {expiryRows.length === 0 ? (
              <View className="rounded-xl border border-gray-200 bg-white p-3">
                <Text className="text-xs text-gray-500">No items with expiry dates yet.</Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};

export default InventoryReportScreen;
