import HeaderName from '@/components/header/HeaderName';
import {
  AppSettingsRepo,
  ReadingsRepo,
  StoresRepo,
  UsersRepo,
  getDb,
  type SalesSummary,
} from '@/db';
import { useAuth } from '@/context/auth';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type XReadingRow = {
  id: number;
  cashier_name: string | null;
  from_datetime: string;
  to_datetime: string;
  gross_sales: number;
  total_discounts: number;
  net_sales: number;
  vatable_sales: number;
  vat_amount: number;
  vat_exempt_sales: number;
  cash_sales: number;
  card_sales: number;
  ewallet_sales: number;
  total_transactions: number;
  void_count: number;
  void_amount: number;
  generated_at: string;
};

const toSqlDateTime = (value: Date) => {
  const yyyy = value.getFullYear();
  const mm = String(value.getMonth() + 1).padStart(2, '0');
  const dd = String(value.getDate()).padStart(2, '0');
  const hh = String(value.getHours()).padStart(2, '0');
  const min = String(value.getMinutes()).padStart(2, '0');
  const ss = String(value.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
};
const nowIso = () => toSqlDateTime(new Date());
const startOfBusinessDate = (businessDate: string) => `${businessDate} 00:00:00`;
const endOfBusinessDate = (businessDate: string) => `${businessDate} 23:59:59`;
const startOfTodayIso = () => {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  return toSqlDateTime(start);
};
const toBusinessDate = (value?: string) => (value?.trim() || nowIso()).slice(0, 10);

const emptySummary: SalesSummary = {
  gross_sales: 0,
  total_discounts: 0,
  net_sales: 0,
  vatable_sales: 0,
  vat_amount: 0,
  vat_exempt_sales: 0,
  cash_sales: 0,
  card_sales: 0,
  ewallet_sales: 0,
  total_transactions: 0,
  void_count: 0,
  void_amount: 0,
};

const metricCard = (label: string, value: number) => (
  <View className="w-[48%] rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
    <Text className="text-[10px] font-semibold uppercase text-gray-500">{label}</Text>
    <Text className="mt-1 text-xs font-semibold text-gray-900">{value.toFixed(2)}</Text>
  </View>
);

const XReadingScreen = () => {
  const router = useRouter();
  const { user } = useAuth();
  const [fromDatetime, setFromDatetime] = useState(startOfTodayIso());
  const [toDatetime, setToDatetime] = useState(nowIso());
  const [rows, setRows] = useState<XReadingRow[]>([]);
  const [summary, setSummary] = useState<SalesSummary>(emptySummary);
  const [currentUserLabel, setCurrentUserLabel] = useState<string>('N/A');
  const [hasTenderDeclaration, setHasTenderDeclaration] = useState(true);
  const [hasSavedForBusinessDate, setHasSavedForBusinessDate] = useState(false);
  const [validationNote, setValidationNote] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const [hasLoadedSummary, setHasLoadedSummary] = useState(false);
  const isRefreshingRef = useRef(false);

  const loadRows = useCallback(async (storeId: number, cashierId: number, businessDate: string) => {
    const db = await getDb();
    const data = await ReadingsRepo.listXReadings(db, storeId, 100, cashierId, businessDate);
    setRows(data as XReadingRow[]);
  }, []);

  const refreshSummary = useCallback(async () => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    setIsRefreshing(true);
    try {
      const db = await getDb();
      const storeId = await StoresRepo.getDefaultId(db);
      const cashierId =
        user?.id && Number(user.id) > 0
          ? Number(user.id)
          : await UsersRepo.getDefaultCashierId(db, storeId);
      const username = String(user?.username ?? '').trim();
      setCurrentUserLabel(username ? `@${username}` : `User #${cashierId}`);
      const businessDate = await AppSettingsRepo.getBusinessDate(db);
      const rangeFrom = fromDatetime.trim() || startOfBusinessDate(businessDate);
      const rangeTo = toDatetime.trim() || endOfBusinessDate(businessDate);
      const rangeSummary = await ReadingsRepo.getCashierSalesSummary(db, {
        store_id: storeId,
        cashier_user_id: cashierId,
        from_datetime: rangeFrom,
        to_datetime: rangeTo,
      });
      const dateSummary = await ReadingsRepo.getCashierSalesSummaryByBusinessDate(db, {
        store_id: storeId,
        cashier_user_id: cashierId,
        business_date: businessDate,
      });
      const shouldUseDateSummary =
        Number(dateSummary.total_transactions ?? 0) >
          Number(rangeSummary.total_transactions ?? 0) ||
        Number(dateSummary.net_sales ?? 0) > Number(rangeSummary.net_sales ?? 0) ||
        Number(dateSummary.void_count ?? 0) > Number(rangeSummary.void_count ?? 0) ||
        Number(dateSummary.void_amount ?? 0) > Number(rangeSummary.void_amount ?? 0);
      const computed =
        shouldUseDateSummary ||
        (Number(rangeSummary.total_transactions ?? 0) <= 0 &&
          Number(rangeSummary.net_sales ?? 0) <= 0 &&
          Number(rangeSummary.void_count ?? 0) <= 0)
          ? dateSummary
          : rangeSummary;
      const hasTender = await ReadingsRepo.hasCashierTenderDeclarationOnBusinessDate(db, {
        store_id: storeId,
        cashier_user_id: cashierId,
        business_date: businessDate,
      });
      const hasXReadingForDate = await ReadingsRepo.hasCashierXReadingOnBusinessDate(db, {
        store_id: storeId,
        cashier_user_id: cashierId,
        business_date: businessDate,
      });
      setHasTenderDeclaration(hasTender);
      setHasSavedForBusinessDate(hasXReadingForDate);
      if (!hasTender) {
        setValidationNote(
          `User must save Tender Declaration for ${businessDate} before saving X-Reading.`,
        );
      } else if (hasXReadingForDate) {
        setValidationNote(`X-Reading for ${businessDate} is already saved.`);
      } else {
        setValidationNote(null);
      }
      setSummary(computed);
      setHasLoadedSummary(true);
      return {
        db,
        storeId,
        cashierId,
        computed,
        businessDate,
        hasTenderDeclaration: hasTender,
        hasXReadingForDate,
      };
    } finally {
      isRefreshingRef.current = false;
      setIsRefreshing(false);
    }
  }, [fromDatetime, toDatetime, user?.id, user?.username]);

  const refreshAll = useCallback(async () => {
    setIsPullRefreshing(true);
    try {
      const scope = await refreshSummary();
      if (!scope) return;
      await loadRows(scope.storeId, scope.cashierId, scope.businessDate);
    } finally {
      setIsPullRefreshing(false);
    }
  }, [loadRows, refreshSummary]);

  useFocusEffect(
    useCallback(() => {
      refreshAll().catch(console.error);
    }, [refreshAll]),
  );

  const handleSave = () => {
    if (isSaving) return;
    setIsSaving(true);
    (async () => {
      const scope = await refreshSummary();
      if (!scope) return;
      if (!scope.hasTenderDeclaration) return;
      if (scope.hasXReadingForDate) return;

      await ReadingsRepo.createXReading(scope.db, {
        store_id: scope.storeId,
        cashier_user_id: scope.cashierId,
        from_datetime: fromDatetime.trim() || startOfBusinessDate(scope.businessDate),
        to_datetime: toDatetime.trim() || endOfBusinessDate(scope.businessDate),
        ...scope.computed,
      });

      setFromDatetime(startOfBusinessDate(scope.businessDate));
      setToDatetime(endOfBusinessDate(scope.businessDate));
      setSummary(emptySummary);
      setHasSavedForBusinessDate(true);
      setValidationNote(`X-Reading for ${scope.businessDate} is already saved.`);
      await loadRows(scope.storeId, scope.cashierId, scope.businessDate);
    })()
      .catch(console.error)
      .finally(() => setIsSaving(false));
  };

  const isSaveDisabled =
    isSaving ||
    isRefreshing ||
    isPullRefreshing ||
    !hasTenderDeclaration ||
    hasSavedForBusinessDate;
  const isSummaryLoading = (isRefreshing || isPullRefreshing) && !hasLoadedSummary;

  return (
    <SafeAreaView className="flex-1 bg-custom-gray-input">
      <HeaderName title="X-Reading" onBack={() => router.push('/(tabs)/more')} />

      <ScrollView
        className="flex-1 px-4 py-3"
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={() => {
              refreshAll().catch(console.error);
            }}
          />
        }
      >
        <View className="mb-3 rounded-xl border border-blue-200 bg-blue-50 p-3">
          <Text className="text-xs font-semibold uppercase text-blue-800">User Snapshot</Text>
          <Text className="mt-1 text-[12px] text-blue-900">{`User: ${currentUserLabel}`}</Text>
          <Text className="mt-1 text-[12px] text-blue-900">{`Saved records: ${rows.length}`}</Text>
          <Text className="mt-1 text-[12px] text-blue-900">
            {`Transactions: ${summary.total_transactions} | Voids: ${summary.void_count} (${summary.void_amount.toFixed(2)})`}
          </Text>
        </View>

        <View className="rounded-xl border border-gray-200 bg-white p-3">
          <Text className="mb-2 text-xs font-semibold uppercase text-gray-600">Range</Text>

          <Text className="mb-1 text-[11px] font-semibold uppercase text-gray-500">
            From Datetime
          </Text>
          <TextInput
            value={fromDatetime}
            onChangeText={setFromDatetime}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
            placeholderTextColor="#94a3b8"
            placeholder="2026-02-24 00:00:00"
          />

          <Text className="mb-1 mt-2 text-[11px] font-semibold uppercase text-gray-500">
            To Datetime
          </Text>
          <TextInput
            value={toDatetime}
            onChangeText={setToDatetime}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
            placeholderTextColor="#94a3b8"
            placeholder="2026-02-24 16:00:00"
          />

          <Pressable
            onPress={() => {
              refreshSummary().catch(console.error);
            }}
            disabled={isRefreshing}
            className={`mt-3 rounded-lg py-2.5 ${isRefreshing ? 'bg-gray-300' : 'bg-blue-600'}`}
          >
            <Text className="text-center text-xs font-semibold text-white">
              {isRefreshing ? 'Refreshing...' : 'Compute From Sales'}
            </Text>
          </Pressable>

          <Text className="mb-2 mt-3 text-xs font-semibold uppercase text-gray-600">
            Sales Summary (User)
          </Text>
          {isSummaryLoading ? (
            <View className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-4">
              <ActivityIndicator size="small" color="#2563eb" />
              <Text className="mt-2 text-center text-xs text-gray-600">
                Loading sales summary...
              </Text>
            </View>
          ) : (
            <View className="flex-row flex-wrap justify-between gap-y-2">
              {metricCard('Gross', summary.gross_sales)}
              {metricCard('Discount', summary.total_discounts)}
              {metricCard('Net', summary.net_sales)}
              {metricCard('Vatable', summary.vatable_sales)}
              {metricCard('VAT', summary.vat_amount)}
              {metricCard('VAT Exempt', summary.vat_exempt_sales)}
              {metricCard('Cash', summary.cash_sales)}
              {metricCard('Card', summary.card_sales)}
              {metricCard('E-Wallet', summary.ewallet_sales)}
              {metricCard('Tx Count', summary.total_transactions)}
              {metricCard('Void Count', summary.void_count)}
              {metricCard('Void Amount', summary.void_amount)}
            </View>
          )}

          <Pressable
            onPress={handleSave}
            disabled={isSaveDisabled}
            className={`mt-3 rounded-lg py-2.5 ${isSaveDisabled ? 'bg-gray-300' : 'bg-custom-green'}`}
          >
            <Text className="text-center text-xs font-semibold text-white">
              {isSaving ? 'Saving...' : 'Save X-Reading'}
            </Text>
          </Pressable>
          {validationNote ? (
            <View className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
              <Text className="text-[11px] font-medium text-amber-800">{validationNote}</Text>
            </View>
          ) : null}
        </View>

        <View className="mt-3 gap-2 pb-8">
          {rows.map((row) => (
            <View key={`xr-${row.id}`} className="rounded-xl border border-gray-200 bg-white p-3">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-semibold text-gray-900">{`#${row.id}`}</Text>
                <Text className="text-[11px] text-gray-500">{row.cashier_name ?? 'Unknown'}</Text>
              </View>
              <Text className="mt-1 text-[11px] text-gray-600">{`${row.from_datetime} -> ${row.to_datetime}`}</Text>
              <Text className="mt-1 text-[11px] text-gray-700">{`Gross ${row.gross_sales.toFixed(2)} | Discount ${row.total_discounts.toFixed(2)} | Net ${row.net_sales.toFixed(2)}`}</Text>
              <Text className="mt-1 text-[11px] text-gray-700">
                {`Vatable ${row.vatable_sales.toFixed(2)} | VAT ${row.vat_amount.toFixed(2)} | Exempt ${row.vat_exempt_sales.toFixed(2)}`}
              </Text>
              <Text className="mt-1 text-[11px] text-gray-700">
                {`Cash ${row.cash_sales.toFixed(2)} | Card ${row.card_sales.toFixed(2)} | E-wallet ${row.ewallet_sales.toFixed(2)}`}
              </Text>
              <Text className="mt-1 text-[11px] text-gray-500">
                {`Tx ${row.total_transactions} | Voids ${row.void_count} (${row.void_amount.toFixed(2)})`}
              </Text>
            </View>
          ))}
          {rows.length === 0 ? (
            <View className="rounded-xl border border-gray-200 bg-white p-3">
              <Text className="text-xs text-gray-500">
                {`No X-Readings for ${toBusinessDate(toDatetime)} yet.`}
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default XReadingScreen;
