import HeaderName from '@/components/header/HeaderName';
import { InventoryRepo, StoresRepo, getDb } from '@/db';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type StockMovementRow = {
  id: number;
  item_name: string;
  movement_type: string;
  qty_before: number;
  qty_change: number;
  qty_after: number;
  reference_type: string | null;
  reference_id: number | null;
  created_by_name: string | null;
  created_at: string;
};

const movementFilters = ['all', 'sale', 'restock', 'pull_out', 'adjustment'] as const;
type MovementFilter = (typeof movementFilters)[number];

const StockMovementScreen = () => {
  const router = useRouter();
  const [rows, setRows] = useState<StockMovementRow[]>([]);
  const [movementFilter, setMovementFilter] = useState<MovementFilter>('all');
  const [itemQuery, setItemQuery] = useState('');

  const loadRows = useCallback(async () => {
    const db = await getDb();
    const storeId = await StoresRepo.getDefaultId(db);
    const data = await InventoryRepo.listStockMovements(db, storeId, 200);
    setRows(data as StockMovementRow[]);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadRows().catch(console.error);
    }, [loadRows]),
  );

  const filteredRows = useMemo(() => {
    const q = itemQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (movementFilter !== 'all' && row.movement_type !== movementFilter) return false;
      if (!q) return true;
      return row.item_name.toLowerCase().includes(q);
    });
  }, [itemQuery, movementFilter, rows]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, row) => {
        if (row.qty_change > 0) acc.in += row.qty_change;
        if (row.qty_change < 0) acc.out += Math.abs(row.qty_change);
        return acc;
      },
      { in: 0, out: 0 },
    );
  }, [filteredRows]);

  return (
    <SafeAreaView className="flex-1 bg-custom-gray-input">
      <HeaderName title="Stock Movement" onBack={() => router.push('/(tabs)/more')} />

      <ScrollView className="flex-1 px-4 py-3">
        <View className="mb-3 rounded-xl border border-blue-200 bg-blue-50 p-3">
          <Text className="text-xs font-semibold uppercase text-blue-800">Movement Summary</Text>
          <Text className="mt-1 text-[12px] text-blue-900">{`Records: ${filteredRows.length}`}</Text>
          <Text className="mt-1 text-[12px] text-blue-900">{`Total In: ${totals.in.toFixed(2)}`}</Text>
          <Text className="mt-1 text-[12px] text-blue-900">{`Total Out: ${totals.out.toFixed(2)}`}</Text>
        </View>

        <View className="rounded-xl border border-gray-200 bg-white p-3">
          <Text className="mb-1 text-[11px] font-semibold uppercase text-gray-500">
            Search Item
          </Text>
          <TextInput
            value={itemQuery}
            onChangeText={setItemQuery}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
            placeholder="Type item name"
            placeholderTextColor="#94a3b8"
          />

          <Text className="mb-1 mt-2 text-[11px] font-semibold uppercase text-gray-500">
            Type Filter
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-2">
              {movementFilters.map((filter) => (
                <Pressable
                  key={filter}
                  onPress={() => setMovementFilter(filter)}
                  className={`rounded-full border px-3 py-1.5 ${
                    movementFilter === filter
                      ? 'border-custom-green bg-green-50'
                      : 'border-gray-300 bg-white'
                  }`}
                >
                  <Text
                    className={`text-[11px] ${
                      movementFilter === filter ? 'text-green-700' : 'text-gray-700'
                    }`}
                  >
                    {filter.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>

          <Pressable
            onPress={() => loadRows().catch(console.error)}
            className="mt-3 rounded-lg border border-gray-300 bg-gray-50 py-2"
          >
            <Text className="text-center text-xs font-semibold text-gray-700">Refresh</Text>
          </Pressable>
        </View>

        <View className="mt-3 gap-2 pb-8">
          {filteredRows.map((row) => (
            <View key={`sm-${row.id}`} className="rounded-xl border border-gray-200 bg-white p-3">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-semibold text-gray-900">{`#${row.id} ${row.item_name}`}</Text>
                <Text className="text-[11px] font-semibold text-gray-700">{row.movement_type}</Text>
              </View>
              <Text className="mt-1 text-[11px] text-gray-700">
                {`Before ${row.qty_before} | Change ${row.qty_change} | After ${row.qty_after}`}
              </Text>
              <Text className="mt-1 text-[11px] text-gray-500">
                {`Ref: ${row.reference_type ?? 'N/A'} ${row.reference_id ?? ''}`}
              </Text>
              <Text className="mt-1 text-[11px] text-gray-500">
                {`By: ${row.created_by_name ?? 'Unknown'} | ${row.created_at}`}
              </Text>
            </View>
          ))}
          {filteredRows.length === 0 ? (
            <View className="rounded-xl border border-gray-200 bg-white p-3">
              <Text className="text-xs text-gray-500">
                No stock movement records for this filter.
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default StockMovementScreen;
