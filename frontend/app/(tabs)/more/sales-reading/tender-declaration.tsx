import HeaderName from '@/components/header/HeaderName';
import { ReadingsRepo, StoresRepo, UsersRepo, getDb, type SalesSummary } from '@/db';
import { useAuth } from '@/context/auth';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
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

type TenderRow = {
  id: number;
  cashier_name: string | null;
  shift_started_at: string;
  shift_ended_at: string | null;
  opening_cash: number;
  expected_cash: number;
  expected_card: number;
  expected_ewallet: number;
  declared_cash: number;
  declared_card: number;
  declared_ewallet: number;
  variance: number;
  notes: string | null;
  created_at: string;
};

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

const nowIso = () => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
};
const toBusinessDate = (value?: string) => (value?.trim() || nowIso()).slice(0, 10);

const toNumber = (value: string) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const numberField = (
  label: string,
  value: string,
  setValue: (value: string) => void,
  placeholder = '0.00',
) => (
  <View className="flex-1">
    <Text className="mb-1 text-[11px] font-semibold uppercase text-gray-500">{label}</Text>
    <TextInput
      value={value}
      onChangeText={setValue}
      placeholder={placeholder}
      keyboardType="decimal-pad"
      className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900"
      placeholderTextColor="#94a3b8"
    />
  </View>
);

const TenderDeclarationScreen = () => {
  const router = useRouter();
  const { user } = useAuth();
  const [shiftStartedAt, setShiftStartedAt] = useState(nowIso());
  const [shiftEndedAt, setShiftEndedAt] = useState('');
  const [openingCash, setOpeningCash] = useState('0');
  const [declaredCash, setDeclaredCash] = useState('0');
  const [declaredCard, setDeclaredCard] = useState('0');
  const [declaredEwallet, setDeclaredEwallet] = useState('0');
  const [notes, setNotes] = useState('');
  const [rows, setRows] = useState<TenderRow[]>([]);
  const [summary, setSummary] = useState<SalesSummary>(emptySummary);
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshingExpected, setIsRefreshingExpected] = useState(false);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const [hasLoadedExpected, setHasLoadedExpected] = useState(false);
  const [currentUserLabel, setCurrentUserLabel] = useState<string>('N/A');
  const [hasSavedForBusinessDate, setHasSavedForBusinessDate] = useState(false);
  const [validationNote, setValidationNote] = useState<string | null>(null);
  const isRefreshingExpectedRef = useRef(false);

  const declaredTotal = useMemo(
    () => toNumber(declaredCash) + toNumber(declaredCard) + toNumber(declaredEwallet),
    [declaredCash, declaredCard, declaredEwallet],
  );
  const variancePreview = useMemo(
    () => declaredTotal - summary.net_sales,
    [declaredTotal, summary],
  );
  const latestRow = rows[0];

  const loadRows = useCallback(async (storeId: number, cashierId: number, businessDate: string) => {
    const db = await getDb();
    const data = await ReadingsRepo.listTenderDeclarations(
      db,
      storeId,
      100,
      cashierId,
      businessDate,
    );
    setRows(data as TenderRow[]);
  }, []);

  const refreshExpected = useCallback(async () => {
    if (isRefreshingExpectedRef.current) return;
    isRefreshingExpectedRef.current = true;
    setIsRefreshingExpected(true);
    try {
      const db = await getDb();
      const storeId = await StoresRepo.getDefaultId(db);
      const cashierId =
        user?.id && Number(user.id) > 0
          ? Number(user.id)
          : await UsersRepo.getDefaultCashierId(db, storeId);
      const username = String(user?.username ?? '').trim();
      setCurrentUserLabel(username ? `@${username}` : `User #${cashierId}`);
      const businessDate = toBusinessDate(shiftStartedAt);
      const rangeSummary = await ReadingsRepo.getCashierSalesSummary(db, {
        store_id: storeId,
        cashier_user_id: cashierId,
        from_datetime: shiftStartedAt.trim() || nowIso(),
        to_datetime: shiftEndedAt.trim() || nowIso(),
      });
      const dateSummary = await ReadingsRepo.getCashierSalesSummaryByBusinessDate(db, {
        store_id: storeId,
        cashier_user_id: cashierId,
        business_date: businessDate,
      });
      const computed =
        Number(rangeSummary.total_transactions ?? 0) > 0 ||
        Number(rangeSummary.net_sales ?? 0) > 0 ||
        Number(rangeSummary.void_count ?? 0) > 0
          ? rangeSummary
          : dateSummary;
      const hasTenderDeclarationForDate =
        await ReadingsRepo.hasCashierTenderDeclarationOnBusinessDate(db, {
          store_id: storeId,
          cashier_user_id: cashierId,
          business_date: businessDate,
        });
      setHasSavedForBusinessDate(hasTenderDeclarationForDate);
      setValidationNote(
        hasTenderDeclarationForDate
          ? `Tender Declaration for ${businessDate} is already saved.`
          : null,
      );
      setSummary(computed);
      setHasLoadedExpected(true);
      return { db, storeId, cashierId, computed, businessDate, hasTenderDeclarationForDate };
    } finally {
      isRefreshingExpectedRef.current = false;
      setIsRefreshingExpected(false);
    }
  }, [shiftEndedAt, shiftStartedAt, user?.id, user?.username]);

  const refreshAll = useCallback(async () => {
    setIsPullRefreshing(true);
    try {
      const scope = await refreshExpected();
      if (!scope) return;
      await loadRows(scope.storeId, scope.cashierId, scope.businessDate);
    } finally {
      setIsPullRefreshing(false);
    }
  }, [loadRows, refreshExpected]);

  useFocusEffect(
    useCallback(() => {
      refreshAll().catch(console.error);
    }, [refreshAll]),
  );

  const handleSave = () => {
    if (isSaving) return;
    setIsSaving(true);
    (async () => {
      const scope = await refreshExpected();
      if (!scope) return;
      if (scope.hasTenderDeclarationForDate) return;

      await ReadingsRepo.createTenderDeclaration(scope.db, {
        store_id: scope.storeId,
        cashier_user_id: scope.cashierId,
        shift_started_at: shiftStartedAt.trim() || nowIso(),
        shift_ended_at: shiftEndedAt.trim() || null,
        opening_cash: toNumber(openingCash),
        expected_cash: scope.computed.net_sales,
        expected_card: scope.computed.card_sales,
        expected_ewallet: scope.computed.ewallet_sales,
        declared_cash: toNumber(declaredCash),
        declared_card: toNumber(declaredCard),
        declared_ewallet: toNumber(declaredEwallet),
        notes: notes.trim() || null,
      });

      setShiftStartedAt(nowIso());
      setShiftEndedAt('');
      setOpeningCash('0');
      setDeclaredCash('0');
      setDeclaredCard('0');
      setDeclaredEwallet('0');
      setNotes('');
      setSummary(emptySummary);
      setHasSavedForBusinessDate(true);
      setValidationNote(`Tender Declaration for ${scope.businessDate} is already saved.`);

      await loadRows(scope.storeId, scope.cashierId, scope.businessDate);
    })()
      .catch(console.error)
      .finally(() => setIsSaving(false));
  };

  const isExpectedLoading = (isRefreshingExpected || isPullRefreshing) && !hasLoadedExpected;
  const isSaveDisabled =
    isSaving || isRefreshingExpected || isPullRefreshing || hasSavedForBusinessDate;

  return (
    <SafeAreaView className="flex-1 bg-custom-gray-input">
      <HeaderName title="Tender Declaration" onBack={() => router.push('/(tabs)/more')} />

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
        <View className="mb-3 rounded-xl border border-green-200 bg-green-50 p-3">
          <Text className="text-xs font-semibold uppercase text-green-800">Quick Summary</Text>
          <Text className="mt-1 text-[12px] text-green-900">{`User: ${currentUserLabel}`}</Text>
          <Text className="mt-1 text-[12px] text-green-900">{`Records: ${rows.length}`}</Text>
          <Text className="mt-1 text-[12px] text-green-900">
            {`Expected Total: ${summary.net_sales.toFixed(2)}`}
          </Text>
          <Text className="mt-1 text-[12px] text-green-900">
            {`Void Amount: ${summary.void_amount.toFixed(2)} (${summary.void_count})`}
          </Text>
          <Text className="mt-1 text-[12px] text-green-900">
            {`Expected Mix C:${summary.cash_sales.toFixed(2)} | Card:${summary.card_sales.toFixed(2)} | E:${summary.ewallet_sales.toFixed(2)}`}
          </Text>
          <Text className="mt-1 text-[12px] text-green-900">
            {`Latest Variance: ${latestRow ? latestRow.variance.toFixed(2) : '0.00'}`}
          </Text>
        </View>

        <View className="rounded-xl border border-gray-200 bg-white p-3">
          <Text className="mb-2 text-xs font-semibold uppercase text-gray-600">Create Record</Text>

          <View className="flex-row items-center gap-2">
            <View className="flex-1">
              <Text className="mb-1 text-[11px] font-semibold uppercase text-gray-500">
                Shift Started At
              </Text>
              <TextInput
                value={shiftStartedAt}
                onChangeText={setShiftStartedAt}
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
                placeholder="2026-02-24T08:00:00.000Z"
                placeholderTextColor="#94a3b8"
              />
            </View>
            <Pressable
              onPress={() => setShiftStartedAt(nowIso())}
              className="mt-5 rounded-lg border border-gray-300 bg-gray-100 px-3 py-2"
            >
              <Text className="text-[11px] font-semibold text-gray-700">Set Now</Text>
            </Pressable>
          </View>

          <View className="mt-2 flex-row items-center gap-2">
            <View className="flex-1">
              <Text className="mb-1 text-[11px] font-semibold uppercase text-gray-500">
                Shift Ended At
              </Text>
              <TextInput
                value={shiftEndedAt}
                onChangeText={setShiftEndedAt}
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
                placeholder="Optional ISO datetime (defaults to now)"
                placeholderTextColor="#94a3b8"
              />
            </View>
            <Pressable
              onPress={() => setShiftEndedAt(nowIso())}
              className="mt-5 rounded-lg border border-gray-300 bg-gray-100 px-3 py-2"
            >
              <Text className="text-[11px] font-semibold text-gray-700">Set Now</Text>
            </Pressable>
          </View>

          <View className="mt-2 flex-row items-center gap-2">
            <View className="flex-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2">
              <Text className="text-[10px] font-semibold uppercase text-blue-700">
                Expected Total
              </Text>
              {isExpectedLoading ? (
                <View className="mt-1 flex-row items-center">
                  <ActivityIndicator size="small" color="#1d4ed8" />
                  <Text className="ml-2 text-xs font-semibold text-blue-900">Loading...</Text>
                </View>
              ) : (
                <Text className="mt-1 text-xs font-semibold text-blue-900">
                  {summary.net_sales.toFixed(2)}
                </Text>
              )}
            </View>
            <Pressable
              onPress={() => {
                refreshExpected().catch(console.error);
              }}
              disabled={isRefreshingExpected}
              className={`mt-3 rounded-lg px-3 py-2 ${
                isRefreshingExpected ? 'bg-gray-300' : 'bg-blue-600'
              }`}
            >
              <Text className="text-[11px] font-semibold text-white">
                {isRefreshingExpected ? 'Refreshing...' : 'Refresh Expected'}
              </Text>
            </Pressable>
          </View>

          <Text className="mb-2 mt-3 text-xs font-semibold uppercase text-gray-600">
            Expected Mix
          </Text>
          <View className="flex-row gap-2">
            <View className="flex-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
              <Text className="text-[10px] font-semibold uppercase text-gray-500">Cash</Text>
              <Text className="mt-1 text-xs font-semibold text-gray-800">
                {isExpectedLoading ? 'Loading...' : summary.cash_sales.toFixed(2)}
              </Text>
            </View>
            <View className="flex-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
              <Text className="text-[10px] font-semibold uppercase text-gray-500">Card</Text>
              <Text className="mt-1 text-xs font-semibold text-gray-800">
                {isExpectedLoading ? 'Loading...' : summary.card_sales.toFixed(2)}
              </Text>
            </View>
            <View className="flex-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
              <Text className="text-[10px] font-semibold uppercase text-gray-500">E-Wallet</Text>
              <Text className="mt-1 text-xs font-semibold text-gray-800">
                {isExpectedLoading ? 'Loading...' : summary.ewallet_sales.toFixed(2)}
              </Text>
            </View>
          </View>

          <Text className="mb-2 mt-3 text-xs font-semibold uppercase text-gray-600">
            Declared Mix
          </Text>
          <View className="flex-row gap-2">
            {numberField('Declared Cash', declaredCash, setDeclaredCash)}
            {numberField('Declared Card', declaredCard, setDeclaredCard)}
            {numberField('Declared E-Wallet', declaredEwallet, setDeclaredEwallet)}
          </View>

          <View className="mt-3 flex-row gap-2">
            {numberField('Opening Cash', openingCash, setOpeningCash)}
          </View>

          <View
            className={`mt-3 rounded-lg px-3 py-2 ${
              variancePreview >= 0 ? 'bg-green-50' : 'bg-red-50'
            }`}
          >
            <Text
              className={`text-xs font-semibold ${
                variancePreview >= 0 ? 'text-green-700' : 'text-red-700'
              }`}
            >
              {`Variance Preview (Declared Total - Expected Total): ${variancePreview.toFixed(2)}`}
            </Text>
          </View>

          <Text className="mb-1 mt-3 text-[11px] font-semibold uppercase text-gray-500">Notes</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
            placeholder="Optional notes for this shift"
            placeholderTextColor="#94a3b8"
          />

          <Pressable
            onPress={handleSave}
            disabled={isSaveDisabled}
            className={`mt-3 rounded-lg py-2.5 ${isSaveDisabled ? 'bg-gray-300' : 'bg-custom-green'}`}
          >
            <Text className="text-center text-xs font-semibold text-white">
              {isSaving ? 'Saving...' : 'Save Tender Declaration'}
            </Text>
          </Pressable>
          {validationNote ? (
            <View className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
              <Text className="text-[11px] font-medium text-amber-800">{validationNote}</Text>
            </View>
          ) : null}
        </View>

        <View className="mt-3 gap-2 pb-8">
          {rows.map((row) => {
            const expectedCashPortion =
              row.expected_cash - row.expected_card - row.expected_ewallet;
            const declaredTotalRow = row.declared_cash + row.declared_card + row.declared_ewallet;

            return (
              <View key={`td-${row.id}`} className="rounded-xl border border-gray-200 bg-white p-3">
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs font-semibold text-gray-900">{`#${row.id}`}</Text>
                  <Text className="text-[11px] text-gray-500">{row.cashier_name ?? 'Unknown'}</Text>
                </View>
                <Text className="mt-1 text-[11px] text-gray-600">{`Start: ${row.shift_started_at}`}</Text>
                <Text className="mt-1 text-[11px] text-gray-600">{`End: ${row.shift_ended_at ?? 'Open shift'}`}</Text>
                <Text className="mt-1 text-[11px] text-gray-700">{`Expected Total ${row.expected_cash.toFixed(2)}`}</Text>
                <Text className="mt-1 text-[11px] text-gray-700">
                  {`Expected Mix C:${expectedCashPortion.toFixed(2)} | Card:${row.expected_card.toFixed(2)} | E:${row.expected_ewallet.toFixed(2)}`}
                </Text>
                <Text className="mt-1 text-[11px] text-gray-700">
                  {`Declared Mix C:${row.declared_cash.toFixed(2)} | Card:${row.declared_card.toFixed(2)} | E:${row.declared_ewallet.toFixed(2)} | Total:${declaredTotalRow.toFixed(2)}`}
                </Text>
                <Text
                  className={`mt-1 text-[11px] font-semibold ${
                    row.variance >= 0 ? 'text-green-700' : 'text-red-700'
                  }`}
                >
                  {`Variance: ${row.variance.toFixed(2)}`}
                </Text>
                {row.notes ? (
                  <Text className="mt-1 text-[11px] text-gray-500">{row.notes}</Text>
                ) : null}
              </View>
            );
          })}
          {rows.length === 0 ? (
            <View className="rounded-xl border border-gray-200 bg-white p-3">
              <Text className="text-xs text-gray-500">
                {`No tender declarations for ${toBusinessDate(shiftStartedAt)} yet.`}
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default TenderDeclarationScreen;
