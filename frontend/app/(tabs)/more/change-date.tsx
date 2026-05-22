import HeaderName from '@/components/header/HeaderName';
import { AppSettingsRepo, ReadingsRepo, StoresRepo, getDb } from '@/db';
import { useAuth } from '@/context/auth';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const localBusinessDate = () => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const parseBusinessDate = (value: string) => {
  const safe = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : localBusinessDate();
  const [y, m, d] = safe.split('-').map((part) => Number(part));
  return new Date(y, m - 1, d);
};

const formatBusinessDate = (value: Date) => {
  const yyyy = value.getFullYear();
  const mm = String(value.getMonth() + 1).padStart(2, '0');
  const dd = String(value.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const formatDateTimeLabel = (value: string) => {
  const date = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
};

const ChangeDateScreen = () => {
  const router = useRouter();
  const { user, isAdmin } = useAuth();
  const [businessDate, setBusinessDate] = useState(localBusinessDate);
  const [appDateTime, setAppDateTime] = useState('');
  const [showPicker, setShowPicker] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const pickerDate = useMemo(() => parseBusinessDate(businessDate), [businessDate]);

  const loadAppDate = useCallback(async () => {
    setIsLoading(true);
    try {
      const db = await getDb();
      const value = await AppSettingsRepo.getBusinessDateTime(db);
      setAppDateTime(value);
      setBusinessDate(value.slice(0, 10));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!user || !isAdmin) return;
      loadAppDate().catch(console.error);
    }, [isAdmin, loadAppDate, user]),
  );

  const handleSave = () => {
    if (isSaving) return;
    setIsSaving(true);
    setNotice(null);
    (async () => {
      const db = await getDb();
      const storeId = await StoresRepo.getDefaultId(db);
      const latestClosedDate = await ReadingsRepo.getLatestStoreZReadingBusinessDate(db, {
        store_id: storeId,
      });
      const nextBusinessDate = businessDate.trim();

      if (latestClosedDate && nextBusinessDate <= latestClosedDate) {
        setNotice(`Latest Z-Reading is ${latestClosedDate}. Select a future business date only.`);
        return;
      }

      const next = await AppSettingsRepo.setBusinessDate(db, businessDate);
      setAppDateTime(next);
      setBusinessDate(next.slice(0, 10));
      setNotice(`Business date set to ${next.slice(0, 10)}.`);
    })()
      .catch((error) => {
        console.error(error);
        setNotice('Failed to update business date.');
      })
      .finally(() => setIsSaving(false));
  };

  const handleToday = () => {
    if (isSaving) return;
    setIsSaving(true);
    setNotice(null);
    (async () => {
      const db = await getDb();
      const storeId = await StoresRepo.getDefaultId(db);
      const latestClosedDate = await ReadingsRepo.getLatestStoreZReadingBusinessDate(db, {
        store_id: storeId,
      });
      const today = localBusinessDate();
      if (latestClosedDate && today <= latestClosedDate) {
        setNotice(
          `Latest Z-Reading is ${latestClosedDate}. Only future dates are allowed after day close.`,
        );
        return;
      }
      const next = await AppSettingsRepo.resetBusinessDateToToday(db);
      setAppDateTime(next);
      setBusinessDate(next.slice(0, 10));
      setNotice('Business date reset to today.');
    })()
      .catch((error) => {
        console.error(error);
        setNotice('Failed to reset business date.');
      })
      .finally(() => setIsSaving(false));
  };

  return (
    <SafeAreaView className="flex-1 bg-custom-gray-input">
      <HeaderName title="Change Date" onBack={() => router.back()} />

      <View className="flex-1 px-4 py-3">
        {!user || !isAdmin ? (
          <View className="rounded-xl border border-red-200 bg-red-50 p-3">
            <Text className="text-xs font-semibold uppercase text-red-800">Access Denied</Text>
            <Text className="mt-1 text-[12px] text-red-700">
              Only owner/admin users can access Change Date.
            </Text>
          </View>
        ) : (
          <View className="rounded-xl border border-gray-200 bg-white p-3">
            <Text className="text-xs font-semibold uppercase text-gray-600">
              Current App Date-Time
            </Text>
            <Text className="mt-1 text-sm text-gray-900">
              {isLoading ? 'Loading...' : formatDateTimeLabel(appDateTime)}
            </Text>

            <Text className="mb-1 mt-3 text-[11px] font-semibold uppercase text-gray-500">
              Business Date
            </Text>
            <Pressable
              onPress={() => setShowPicker(true)}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2"
            >
              <Text className="text-sm text-gray-900">{businessDate}</Text>
            </Pressable>
            {showPicker ? (
              <DateTimePicker
                value={pickerDate}
                mode="date"
                display="default"
                onChange={(_, selected) => {
                  setShowPicker(false);
                  if (!selected) return;
                  setBusinessDate(formatBusinessDate(selected));
                }}
              />
            ) : null}

            {notice ? (
              <View className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2">
                <Text className="text-[11px] font-medium text-blue-800">{notice}</Text>
              </View>
            ) : null}

            <View className="mt-3 flex-row gap-2">
              <Pressable
                onPress={handleToday}
                disabled={isSaving}
                className={`rounded-lg px-4 py-2.5 ${isSaving ? 'bg-gray-300' : 'bg-gray-600'}`}
              >
                <Text className="text-center text-xs font-semibold text-white">Today</Text>
              </Pressable>
              <Pressable
                onPress={handleSave}
                disabled={isSaving}
                className={`flex-1 rounded-lg py-2.5 ${isSaving ? 'bg-gray-300' : 'bg-custom-green'}`}
              >
                <Text className="text-center text-xs font-semibold text-white">
                  {isSaving ? 'Saving...' : 'Save Date'}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
};

export default ChangeDateScreen;
