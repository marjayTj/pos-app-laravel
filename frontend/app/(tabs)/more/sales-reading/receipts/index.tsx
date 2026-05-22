import HeaderName from '@/components/header/HeaderName';
import DateNavigator from '@/components/reports/DateNavigator';
import { ReadingsRepo, StoresRepo, type SalesReadingReceiptListRow, getDb } from '@/db';
import { useFocusEffect } from '@react-navigation/native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type EntryFilter = 'all' | 'tender' | 'x_reading' | 'z_reading';
type PickerTarget = 'from' | 'to' | null;

const entryFilters: { key: EntryFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'tender', label: 'Tender' },
  { key: 'x_reading', label: 'X-Reading' },
  { key: 'z_reading', label: 'Z-Reading' },
];

const toDateKey = (value: Date) => {
  const yyyy = value.getFullYear();
  const mm = String(value.getMonth() + 1).padStart(2, '0');
  const dd = String(value.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};
const toDateLabel = (value: Date) =>
  value.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });

const typeLabel = (entryType: EntryFilter | SalesReadingReceiptListRow['entry_type']) => {
  if (entryType === 'tender') return 'Tender Declaration';
  if (entryType === 'x_reading') return 'X-Reading';
  if (entryType === 'z_reading') return 'Z-Reading';
  return 'All';
};

const formatMoney = (value: number | null) => `P${Number(value ?? 0).toFixed(2)}`;

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('en-PH', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

const SalesReadingReceiptsScreen = () => {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [fromDate, setFromDate] = useState(new Date());
  const [toDate, setToDate] = useState(new Date());
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);
  const [entryFilter, setEntryFilter] = useState<EntryFilter>('all');
  const [rows, setRows] = useState<SalesReadingReceiptListRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fromKey = useMemo(() => toDateKey(fromDate), [fromDate]);
  const toKey = useMemo(() => toDateKey(toDate), [toDate]);

  const loadRows = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const db = await getDb();
      const storeId = await StoresRepo.getDefaultId(db);
      const data = await ReadingsRepo.listSalesReadingReceipts(db, {
        store_id: storeId,
        date_from: fromKey,
        date_to: toKey,
        entry_type: entryFilter,
        limit: 300,
      });
      setRows(data);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [entryFilter, fromKey, toKey]);

  useFocusEffect(
    useCallback(() => {
      loadRows().catch(console.error);
    }, [loadRows]),
  );

  const onPrev = () => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() - 1);
    setSelectedDate(next);
    setFromDate(next);
    setToDate(next);
  };

  const onNext = () => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + 1);
    setSelectedDate(next);
    setFromDate(next);
    setToDate(next);
  };

  const openDetail = (row: SalesReadingReceiptListRow) => {
    router.push({
      pathname: '/(tabs)/more/sales-reading/receipts/[entryType]/[entryId]',
      params: {
        entryType: row.entry_type,
        entryId: String(row.entry_id),
      },
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-custom-gray-input">
      <HeaderName title="Sales Reading Receipts" onBack={() => router.push('/(tabs)/more')} />

      <DateNavigator date={selectedDate} onPrev={onPrev} onNext={onNext} labelPrefix="Date" />

      <View className="bg-white px-4 py-2">
        <View className="flex-row gap-2">
          <Pressable
            onPress={() => setPickerTarget('from')}
            className="flex-1 rounded-md bg-custom-green px-3 py-2"
          >
            <Text className="text-[10px] uppercase text-green-100">From</Text>
            <Text className="font-poppins-medium text-xs text-white">{toDateLabel(fromDate)}</Text>
          </Pressable>
          <Pressable
            onPress={() => setPickerTarget('to')}
            className="flex-1 rounded-md bg-custom-green px-3 py-2"
          >
            <Text className="text-[10px] uppercase text-green-100">To</Text>
            <Text className="font-poppins-medium text-xs text-white">{toDateLabel(toDate)}</Text>
          </Pressable>
        </View>
        {pickerTarget ? (
          <DateTimePicker
            value={pickerTarget === 'from' ? fromDate : toDate}
            mode="date"
            display="default"
            onChange={(_, selected) => {
              setPickerTarget(null);
              if (!selected) return;
              if (pickerTarget === 'from') setFromDate(selected);
              if (pickerTarget === 'to') setToDate(selected);
              setSelectedDate(selected);
            }}
          />
        ) : null}
      </View>

      <View className="bg-white px-4 pb-3 pt-1">
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-2">
            {entryFilters.map((option) => {
              const selected = option.key === entryFilter;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => setEntryFilter(option.key)}
                  className={`rounded-full px-4 py-2 ${
                    selected ? 'bg-custom-green' : 'bg-gray-100'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${selected ? 'text-white' : 'text-gray-700'}`}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </View>

      <ScrollView
        className="flex-1 px-4 py-3"
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={loadRows} />}
      >
        {isLoading ? (
          <View className="rounded-xl border border-gray-200 bg-white p-4">
            <Text className="text-center text-xs text-gray-500">
              Loading sales reading receipts...
            </Text>
          </View>
        ) : null}

        {!isLoading && rows.length === 0 ? (
          <View className="rounded-xl border border-gray-200 bg-white p-4">
            <Text className="text-center text-xs text-gray-500">
              No records found for selected date / filter.
            </Text>
          </View>
        ) : null}

        {!isLoading ? (
          <View className="gap-2 pb-8">
            {rows.map((row) => (
              <Pressable
                key={`${row.entry_type}-${row.entry_id}`}
                onPress={() => openDetail(row)}
                className="rounded-xl border border-gray-200 bg-white p-3"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs font-semibold text-gray-900">
                    {`${typeLabel(row.entry_type)} #${row.entry_id}`}
                  </Text>
                  <Text className="text-[11px] text-gray-500">{row.business_date}</Text>
                </View>

                <Text className="mt-1 text-[11px] text-gray-600">
                  {`User: ${row.cashier_name ?? 'Unknown'}`}
                </Text>
                <Text className="mt-1 text-[11px] text-gray-600">
                  {`Saved: ${formatDateTime(row.event_datetime)}`}
                </Text>

                {row.entry_type === 'tender' ? (
                  <Text className="mt-1 text-[11px] text-gray-700">
                    {`Expected ${formatMoney(row.expected_total)} | Declared ${formatMoney(row.declared_total)} | Variance ${formatMoney(row.variance)}`}
                  </Text>
                ) : (
                  <Text className="mt-1 text-[11px] text-gray-700">
                    {`Net Sales ${formatMoney(row.net_sales)} | Transactions ${row.total_transactions ?? 0}`}
                  </Text>
                )}
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};

export default SalesReadingReceiptsScreen;
