import HeaderName from '@/components/header/HeaderName';
import { CategoriesRepo, SalesRepo, StoresRepo, getDb } from '@/db';
import { useFocusEffect } from '@react-navigation/native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type ReportType = 'item_ranking' | 'sales_summary' | 'daily_totals' | 'gross_profit';
type PickerTarget = 'from' | 'to' | null;

type CategoryOption = { id: string; name: string };

const REPORT_OPTIONS: { id: ReportType; label: string }[] = [
  { id: 'item_ranking', label: 'Item Ranking' },
  { id: 'sales_summary', label: 'Sales Summary' },
  { id: 'daily_totals', label: 'Daily Totals' },
  { id: 'gross_profit', label: 'Gross Profit' },
];

const formatDateKey = (value: Date) =>
  `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(
    value.getDate(),
  ).padStart(2, '0')}`;

const formatDateLabel = (value: Date) =>
  value.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });

const formatMoney = (value: number) => `P${Number(value ?? 0).toFixed(2)}`;

const SalesReportsScreen = () => {
  const router = useRouter();
  const [reportType, setReportType] = useState<ReportType>('item_ranking');
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d;
  });
  const [toDate, setToDate] = useState(new Date());
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);
  const [categories, setCategories] = useState<CategoryOption[]>([{ id: 'all', name: 'All' }]);
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [isLoading, setIsLoading] = useState(true);

  const [itemRankingRows, setItemRankingRows] = useState<
    {
      item_id: number;
      item_name: string;
      category_name: string;
      total_qty_sold: number;
      total_amount_sold: number;
    }[]
  >([]);
  const [salesSummary, setSalesSummary] = useState<{
    gross_sales: number;
    total_discounts: number;
    net_sales: number;
    total_transactions: number;
    average_sale: number;
  } | null>(null);
  const [dailyTotalsRows, setDailyTotalsRows] = useState<
    {
      business_date: string;
      total_sales: number;
      total_transactions: number;
    }[]
  >([]);
  const [grossProfitReport, setGrossProfitReport] = useState<{
    total_amount_sold: number;
    total_profit: number;
    rows: {
      item_id: number;
      item_name: string;
      category_name: string;
      total_qty_sold: number;
      total_amount_sold: number;
      gross_profit: number;
    }[];
  } | null>(null);

  const fromKey = useMemo(() => formatDateKey(fromDate), [fromDate]);
  const toKey = useMemo(() => formatDateKey(toDate), [toDate]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      (async () => {
        setIsLoading(true);
        const db = await getDb();
        const storeId = await StoresRepo.getDefaultId(db);

        const categoryRows = await CategoriesRepo.listByStore(db, storeId);
        if (!cancelled) {
          setCategories([
            { id: 'all', name: 'All' },
            ...categoryRows.map((row) => ({
              id: String(row.id),
              name: row.name,
            })),
          ]);
        }

        if (reportType === 'item_ranking') {
          const rows = await SalesRepo.getItemRankingReport(db, {
            storeId,
            dateFrom: fromKey,
            dateTo: toKey,
            categoryId: selectedCategoryId === 'all' ? null : Number(selectedCategoryId),
          });
          if (!cancelled) {
            setItemRankingRows(rows);
          }
        } else if (reportType === 'sales_summary') {
          const summary = await SalesRepo.getSalesSummaryByRange(db, {
            storeId,
            dateFrom: fromKey,
            dateTo: toKey,
          });
          if (!cancelled) {
            setSalesSummary(summary);
          }
        } else if (reportType === 'daily_totals') {
          const rows = await SalesRepo.getDailySalesTotals(db, {
            storeId,
            dateFrom: fromKey,
            dateTo: toKey,
          });
          if (!cancelled) {
            setDailyTotalsRows(rows);
          }
        } else if (reportType === 'gross_profit') {
          const report = await SalesRepo.getGrossProfitByRange(db, {
            storeId,
            dateFrom: fromKey,
            dateTo: toKey,
          });
          if (!cancelled) {
            setGrossProfitReport(report);
          }
        }
      })()
        .catch(console.error)
        .finally(() => {
          if (!cancelled) {
            setIsLoading(false);
          }
        });

      return () => {
        cancelled = true;
      };
    }, [fromKey, reportType, selectedCategoryId, toKey]),
  );

  const summaryRows = useMemo(() => {
    if (!salesSummary) return [];
    return [
      { id: 'gross', label: 'Gross Sales', value: formatMoney(salesSummary.gross_sales) },
      {
        id: 'discounts',
        label: 'Total Discounts',
        value: formatMoney(salesSummary.total_discounts),
      },
      { id: 'net', label: 'Net Sales', value: formatMoney(salesSummary.net_sales) },
      {
        id: 'transactions',
        label: 'Total Transactions',
        value: String(salesSummary.total_transactions),
      },
      { id: 'avg', label: 'Average Sale', value: formatMoney(salesSummary.average_sale) },
    ];
  }, [salesSummary]);

  return (
    <SafeAreaView className="flex-1 bg-custom-gray-input">
      <HeaderName title="Sales Reports" onBack={() => router.push('/(tabs)/more')} />

      <ScrollView className="flex-1 px-4 py-3" contentContainerClassName="pb-10">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
          <View className="flex-row gap-2">
            {REPORT_OPTIONS.map((option) => {
              const active = option.id === reportType;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => setReportType(option.id)}
                  className={`rounded-full border px-3 py-1.5 ${
                    active ? 'border-custom-green bg-custom-green' : 'border-gray-300 bg-white'
                  }`}
                >
                  <Text className={`text-xs ${active ? 'text-white' : 'text-gray-700'}`}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        <View className="mb-3 rounded-xl border border-gray-200 bg-white p-3">
          <Text className="text-xs font-semibold uppercase text-gray-500">Date Filter</Text>
          <View className="mt-2 flex-row gap-2">
            <Pressable
              onPress={() => setPickerTarget('from')}
              className="flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2"
            >
              <Text className="text-[10px] uppercase text-gray-400">From</Text>
              <Text className="text-xs text-gray-700">{formatDateLabel(fromDate)}</Text>
            </Pressable>
            <Pressable
              onPress={() => setPickerTarget('to')}
              className="flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2"
            >
              <Text className="text-[10px] uppercase text-gray-400">To</Text>
              <Text className="text-xs text-gray-700">{formatDateLabel(toDate)}</Text>
            </Pressable>
          </View>
        </View>

        {pickerTarget ? (
          <DateTimePicker
            value={pickerTarget === 'from' ? fromDate : toDate}
            mode="date"
            display="default"
            onChange={(_, selectedDate) => {
              setPickerTarget(null);
              if (!selectedDate) return;
              if (pickerTarget === 'from') setFromDate(selectedDate);
              if (pickerTarget === 'to') setToDate(selectedDate);
            }}
          />
        ) : null}

        {reportType === 'item_ranking' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
            <View className="flex-row gap-2">
              {categories.map((option) => {
                const active = option.id === selectedCategoryId;
                return (
                  <Pressable
                    key={option.id}
                    onPress={() => setSelectedCategoryId(option.id)}
                    className={`rounded-full border px-3 py-1.5 ${
                      active ? 'border-custom-green bg-custom-green' : 'border-gray-300 bg-white'
                    }`}
                  >
                    <Text className={`text-xs ${active ? 'text-white' : 'text-gray-700'}`}>
                      {option.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        ) : null}

        {isLoading ? (
          <View className="rounded-xl border border-gray-200 bg-white p-3">
            <Text className="text-xs text-gray-500">Loading report...</Text>
          </View>
        ) : null}

        {!isLoading && reportType === 'item_ranking' ? (
          <View className="gap-2">
            {itemRankingRows.map((row, index) => (
              <View
                key={`item-rank-${row.item_id}-${row.item_name}-${row.category_name}-${index}`}
                className="rounded-xl border border-gray-200 bg-white p-3"
              >
                <Text className="text-sm font-semibold text-gray-900">{row.item_name}</Text>
                <Text className="mt-1 text-[11px] text-gray-500">{row.category_name}</Text>
                <Text className="mt-1 text-[12px] text-gray-700">{`Total Qty Sold: ${row.total_qty_sold}`}</Text>
                <Text className="mt-1 text-[12px] text-gray-700">
                  {`Total Amount Sold: ${formatMoney(row.total_amount_sold)}`}
                </Text>
              </View>
            ))}
            {itemRankingRows.length === 0 ? (
              <View className="rounded-xl border border-gray-200 bg-white p-3">
                <Text className="text-xs text-gray-500">No item ranking data found.</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {!isLoading && reportType === 'sales_summary' ? (
          <View className="gap-2">
            {summaryRows.map((row) => (
              <View key={row.id} className="rounded-xl border border-gray-200 bg-white p-3">
                <Text className="text-[10px] uppercase text-gray-400">{row.label}</Text>
                <Text className="mt-1 text-lg font-semibold text-gray-900">{row.value}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {!isLoading && reportType === 'daily_totals' ? (
          <View className="gap-2">
            {dailyTotalsRows.map((row) => (
              <View
                key={`daily-total-${row.business_date}`}
                className="rounded-xl border border-gray-200 bg-white p-3"
              >
                <Text className="text-sm font-semibold text-gray-900">{row.business_date}</Text>
                <Text className="mt-1 text-[12px] text-gray-700">{`Total Sales: ${formatMoney(
                  row.total_sales,
                )}`}</Text>
                <Text className="mt-1 text-[12px] text-gray-700">
                  {`Transactions: ${row.total_transactions}`}
                </Text>
              </View>
            ))}
            {dailyTotalsRows.length === 0 ? (
              <View className="rounded-xl border border-gray-200 bg-white p-3">
                <Text className="text-xs text-gray-500">No daily totals found.</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {!isLoading && reportType === 'gross_profit' ? (
          <View className="gap-2">
            <View className="rounded-xl border border-gray-200 bg-white p-3">
              <Text className="text-[10px] uppercase text-gray-400">Total Amount Sold</Text>
              <Text className="mt-1 text-lg font-semibold text-gray-900">
                {formatMoney(grossProfitReport?.total_amount_sold ?? 0)}
              </Text>
              <Text className="mt-2 text-[10px] uppercase text-gray-400">Total Gross Profit</Text>
              <Text className="mt-1 text-lg font-semibold text-gray-900">
                {formatMoney(grossProfitReport?.total_profit ?? 0)}
              </Text>
            </View>

            {(grossProfitReport?.rows ?? []).map((row, index) => (
              <View
                key={`gross-profit-${row.item_id}-${row.item_name}-${row.category_name}-${index}`}
                className="rounded-xl border border-gray-200 bg-white p-3"
              >
                <Text className="text-sm font-semibold text-gray-900">{row.item_name}</Text>
                <Text className="mt-1 text-[11px] text-gray-500">{row.category_name}</Text>
                <Text className="mt-1 text-[12px] text-gray-700">{`Qty Sold: ${row.total_qty_sold}`}</Text>
                <Text className="mt-1 text-[12px] text-gray-700">
                  {`Amount Sold: ${formatMoney(row.total_amount_sold)}`}
                </Text>
                <Text className="mt-1 text-[12px] text-gray-700">
                  {`Gross Profit: ${formatMoney(row.gross_profit)}`}
                </Text>
              </View>
            ))}

            {(grossProfitReport?.rows?.length ?? 0) === 0 ? (
              <View className="rounded-xl border border-gray-200 bg-white p-3">
                <Text className="text-xs text-gray-500">No gross profit data found.</Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};

export default SalesReportsScreen;
