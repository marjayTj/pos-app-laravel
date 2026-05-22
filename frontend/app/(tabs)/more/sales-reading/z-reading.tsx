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
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type ZReadingRow = {
  id: number;
  generated_by_name: string | null;
  business_date: string;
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
  tender_declaration_id: number | null;
  generated_at: string;
};

type ZValidationCashier = {
  cashier_user_id: number;
  cashier_name: string | null;
  has_tender_declaration: boolean;
  has_x_reading: boolean;
};

type ZValidationState = {
  totalCashiers: number;
  isReady: boolean;
  missingCashiers: ZValidationCashier[];
};

const todayDate = () => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};
const toNumber = (value: string) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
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

const metricCard = (label: string, value: number) => (
  <View className="w-[48%] rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
    <Text className="text-[10px] font-semibold uppercase text-gray-500">{label}</Text>
    <Text className="mt-1 text-xs font-semibold text-gray-900">{value.toFixed(2)}</Text>
  </View>
);

const ZReadingScreen = () => {
  const router = useRouter();
  const { user } = useAuth();
  const [businessDate, setBusinessDate] = useState(todayDate());
  const [rows, setRows] = useState<ZReadingRow[]>([]);
  const [summary, setSummary] = useState<SalesSummary>(emptySummary);
  const [voidAmountInput, setVoidAmountInput] = useState('0');
  const [generatedByLabel, setGeneratedByLabel] = useState<string>('N/A');
  const [validation, setValidation] = useState<ZValidationState>({
    totalCashiers: 0,
    isReady: true,
    missingCashiers: [],
  });
  const [hasSavedForBusinessDate, setHasSavedForBusinessDate] = useState(false);
  const [validationNote, setValidationNote] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const isRefreshingRef = useRef(false);

  const fromDatetime = `${businessDate} 00:00:00`;
  const toDatetime = `${businessDate} 23:59:59`;

  const loadRows = useCallback(async (storeId: number, selectedBusinessDate: string) => {
    const db = await getDb();
    const data = await ReadingsRepo.listZReadings(db, storeId, 100, selectedBusinessDate);
    setRows(data as ZReadingRow[]);
  }, []);

  const refreshSummary = useCallback(
    async (forcedBusinessDate?: string) => {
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
        setGeneratedByLabel(username ? `@${username}` : `User #${cashierId}`);
        const selectedBusinessDate =
          forcedBusinessDate?.trim() ||
          businessDate.trim() ||
          (await AppSettingsRepo.getBusinessDate(db));
        if (selectedBusinessDate !== businessDate) {
          setBusinessDate(selectedBusinessDate);
        }
        const computed = await ReadingsRepo.getStoreSalesSummaryByBusinessDate(db, {
          store_id: storeId,
          business_date: selectedBusinessDate,
        });
        const zValidation = await ReadingsRepo.getZReadingValidation(db, {
          store_id: storeId,
          business_date: selectedBusinessDate,
        });
        const hasZReadingForDate = await ReadingsRepo.hasStoreZReadingOnBusinessDate(db, {
          store_id: storeId,
          business_date: selectedBusinessDate,
        });
        setHasSavedForBusinessDate(hasZReadingForDate);
        const missingCashiers = zValidation.missing_cashiers.map((row) => ({
          cashier_user_id: row.cashier_user_id,
          cashier_name: row.cashier_name ?? null,
          has_tender_declaration: row.has_tender_declaration,
          has_x_reading: row.has_x_reading,
        }));
        setValidation({
          totalCashiers: zValidation.total_cashiers,
          isReady: zValidation.is_ready,
          missingCashiers,
        });
        if (hasZReadingForDate) {
          setValidationNote(`Z-Reading for ${selectedBusinessDate} is already saved.`);
        } else if (!zValidation.is_ready) {
          const blockers = missingCashiers
            .map((row) => {
              const missing: string[] = [];
              if (!row.has_tender_declaration) missing.push('Tender Declaration');
              if (!row.has_x_reading) missing.push('X-Reading');
              return `${row.cashier_name ?? `User #${row.cashier_user_id}`}: ${missing.join(' + ')}`;
            })
            .join(', ');
          setValidationNote(
            `Complete required steps before Z-Reading for ${selectedBusinessDate}: ${blockers}.`,
          );
        } else {
          setValidationNote(null);
        }
        setSummary(computed);
        setVoidAmountInput(computed.void_amount.toFixed(2));
        return {
          db,
          storeId,
          cashierId,
          computed,
          businessDate: selectedBusinessDate,
          validation: zValidation,
          hasZReadingForDate,
        };
      } finally {
        isRefreshingRef.current = false;
        setIsRefreshing(false);
      }
    },
    [businessDate, user?.id, user?.username],
  );

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const db = await getDb();
        const appBusinessDate = await AppSettingsRepo.getBusinessDate(db);
        const scope = await refreshSummary(appBusinessDate);
        if (!scope) return;
        await loadRows(scope.storeId, scope.businessDate);
      })().catch(console.error);
    }, [loadRows, refreshSummary]),
  );

  const handleSave = () => {
    if (isSaving) return;
    setIsSaving(true);
    (async () => {
      const scope = await refreshSummary();
      if (!scope) return;
      if (!scope.validation.is_ready) return;
      if (scope.hasZReadingForDate) return;
      const voidAmount = Math.max(0, toNumber(voidAmountInput));

      await ReadingsRepo.createZReading(scope.db, {
        store_id: scope.storeId,
        generated_by: scope.cashierId,
        business_date: scope.businessDate,
        from_datetime: `${scope.businessDate} 00:00:00`,
        to_datetime: `${scope.businessDate} 23:59:59`,
        ...scope.computed,
        void_amount: voidAmount,
        tender_declaration_id: null,
      });

      setHasSavedForBusinessDate(true);
      setValidationNote(`Z-Reading for ${scope.businessDate} is already saved.`);
      await loadRows(scope.storeId, scope.businessDate);
    })()
      .catch((error) => {
        console.error(error);
      })
      .finally(() => setIsSaving(false));
  };

  const isSaveDisabled = isSaving || isRefreshing || hasSavedForBusinessDate || !validation.isReady;

  return (
    <SafeAreaView className="flex-1 bg-custom-gray-input">
      <HeaderName title="Z-Reading" onBack={() => router.push('/(tabs)/more')} />

      <ScrollView className="flex-1 px-4 py-3">
        <View className="mb-3 rounded-xl border border-orange-200 bg-orange-50 p-3">
          <Text className="text-xs font-semibold uppercase text-orange-800">
            Day Close Summary (All Users)
          </Text>
          <Text className="mt-1 text-[12px] text-orange-900">
            {`Generated By: ${generatedByLabel}`}
          </Text>
          <Text className="mt-1 text-[12px] text-orange-900">{`Saved records: ${rows.length}`}</Text>
          <Text className="mt-1 text-[12px] text-orange-900">
            {`Transactions: ${summary.total_transactions} | Voids: ${summary.void_count} (${summary.void_amount.toFixed(2)})`}
          </Text>
        </View>

        <View className="rounded-xl border border-gray-200 bg-white p-3">
          <Text className="mb-2 text-xs font-semibold uppercase text-gray-600">
            Business Period
          </Text>

          <Text className="mb-1 text-[11px] font-semibold uppercase text-gray-500">
            Business Date
          </Text>
          <TextInput
            value={businessDate}
            onChangeText={setBusinessDate}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
            placeholder="YYYY-MM-DD"
            placeholderTextColor="#94a3b8"
          />

          <View className="mt-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
            <Text className="text-[11px] text-gray-600">{`From: ${fromDatetime}`}</Text>
            <Text className="mt-1 text-[11px] text-gray-600">{`To: ${toDatetime}`}</Text>
          </View>

          <Pressable
            onPress={() => {
              refreshSummary().catch(console.error);
            }}
            disabled={isRefreshing}
            className={`mt-3 rounded-lg py-2.5 ${isRefreshing ? 'bg-gray-300' : 'bg-orange-500'}`}
          >
            <Text className="text-center text-xs font-semibold text-white">
              {isRefreshing ? 'Refreshing...' : 'Compute From Sales'}
            </Text>
          </Pressable>

          <Text className="mb-2 mt-3 text-xs font-semibold uppercase text-gray-600">
            Sales Summary (All Users)
          </Text>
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

          <Text className="mb-1 mt-3 text-[11px] font-semibold uppercase text-gray-500">
            Void Amount (Editable)
          </Text>
          <TextInput
            value={voidAmountInput}
            onChangeText={setVoidAmountInput}
            keyboardType="decimal-pad"
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
            placeholder="0.00"
            placeholderTextColor="#94a3b8"
          />

          <Pressable
            onPress={handleSave}
            disabled={isSaveDisabled}
            className={`mt-3 rounded-lg py-2.5 ${isSaveDisabled ? 'bg-gray-300' : 'bg-custom-green'}`}
          >
            <Text className="text-center text-xs font-semibold text-white">
              {isSaving ? 'Saving...' : 'Save Z-Reading'}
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
            <View key={`zr-${row.id}`} className="rounded-xl border border-gray-200 bg-white p-3">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-semibold text-gray-900">{`#${row.id}`}</Text>
                <Text className="text-[11px] text-gray-500">
                  {row.generated_by_name ?? 'Unknown'}
                </Text>
              </View>
              <Text className="mt-1 text-[11px] text-gray-700">{`Business Date: ${row.business_date}`}</Text>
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
              <Text className="text-xs text-gray-500">{`No Z-Readings for ${businessDate} yet.`}</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default ZReadingScreen;
