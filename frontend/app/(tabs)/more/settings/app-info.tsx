import HeaderName from '@/components/header/HeaderName';
import { getDb } from '@/db';
import Constants from 'expo-constants';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type CountRow = { count: number };

const tablesToCount = [
  'stores',
  'users',
  'categories',
  'items',
  'sales',
  'sale_items',
  'incoming',
  'outgoing_items',
  'stock_movements',
  'tender_declarations',
  'x_readings',
  'z_readings',
];

const AppInfoScreen = () => {
  const router = useRouter();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [lastUpdatedAt, setLastUpdatedAt] = useState('');

  const loadCounts = useCallback(async () => {
    const db = await getDb();
    const entries = await Promise.all(
      tablesToCount.map(async (table) => {
        const row = await db.getFirstAsync<CountRow>(`SELECT COUNT(*) AS count FROM ${table}`);
        return [table, Number(row?.count ?? 0)] as const;
      }),
    );
    setCounts(Object.fromEntries(entries));
    setLastUpdatedAt(new Date().toLocaleString());
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCounts().catch(console.error);
    }, [loadCounts]),
  );

  const appName = Constants.expoConfig?.name ?? 'App';
  const appVersion = Constants.expoConfig?.version ?? 'Unknown';
  const sdkVersion = Constants.expoConfig?.sdkVersion ?? 'Unknown';

  return (
    <SafeAreaView className="flex-1 bg-custom-gray-input">
      <HeaderName title="App Info" onBack={() => router.back()} />
      <ScrollView className="flex-1 p-4">
        <View className="mb-3 rounded-xl border border-blue-200 bg-blue-50 p-3">
          <Text className="text-sm font-semibold text-gray-800">{appName}</Text>
          <Text className="mt-1 text-xs text-gray-700">{`Version: ${appVersion}`}</Text>
          <Text className="mt-1 text-xs text-gray-700">{`Expo SDK: ${sdkVersion}`}</Text>
          <Text className="mt-1 text-xs text-gray-700">Database: pos.db (SQLite)</Text>
          <Text className="mt-1 text-[11px] text-gray-500">{`Last refresh: ${lastUpdatedAt || 'N/A'}`}</Text>
        </View>

        <Pressable
          onPress={() => loadCounts().catch(console.error)}
          className="mb-3 rounded-lg border border-gray-300 bg-white py-2"
        >
          <Text className="text-center text-xs font-semibold text-gray-700">Refresh Counts</Text>
        </Pressable>

        <View className="mb-3 rounded-xl border border-gray-200 bg-white p-3">
          <Text className="mb-1 text-xs font-semibold uppercase text-gray-500">
            Read-only Diagnostic
          </Text>
          <Text className="text-[11px] leading-4 text-gray-600">
            Counts below are from live SQLite tables and can be used to verify inserts/updates from
            each module.
          </Text>
        </View>

        <View className="rounded-xl border border-gray-200 bg-white p-3">
          <Text className="mb-2 text-xs font-semibold uppercase text-gray-500">Table Counts</Text>
          {tablesToCount.map((table) => (
            <View key={`count-${table}`} className="mb-1 flex-row items-center justify-between">
              <Text className="text-xs text-gray-700">{table}</Text>
              <Text className="text-xs font-semibold text-gray-800">{counts[table] ?? 0}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default AppInfoScreen;
