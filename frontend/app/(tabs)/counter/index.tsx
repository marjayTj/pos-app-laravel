import NewOrdersButton from '@/components/counter/NewOrdersButton';
import AppHeader from '@/components/header/AppHeader';
import NavbarBottom from '@/components/header/NavbarBottom';
import { profile } from '@/constants/icons';
import { useAuth } from '@/context/auth';
import { AppSettingsRepo, ReadingsRepo, StoresRepo, UsersRepo, getDb } from '@/db';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const Counter = () => {
  const router = useRouter();
  const { user } = useAuth();
  const [businessDateTime, setBusinessDateTime] = useState('');
  const [nowLabel, setNowLabel] = useState('');
  const [isTxnLocked, setIsTxnLocked] = useState(false);
  const [lockReason, setLockReason] = useState<string | null>(null);

  const businessDate = useMemo(
    () => (businessDateTime.trim() ? businessDateTime.slice(0, 10) : ''),
    [businessDateTime],
  );

  const loadCounterState = useCallback(async () => {
    const db = await getDb();
    const storeId = await StoresRepo.getDefaultId(db);
    const cashierId =
      user?.id && Number(user.id) > 0
        ? Number(user.id)
        : await UsersRepo.getDefaultCashierId(db, storeId);

    const appDateTime = await AppSettingsRepo.getBusinessDateTime(db);
    const appDate = appDateTime.slice(0, 10);
    const hasTender = await ReadingsRepo.hasCashierTenderDeclarationOnBusinessDate(db, {
      store_id: storeId,
      cashier_user_id: cashierId,
      business_date: appDate,
    });
    const hasXReading = await ReadingsRepo.hasCashierXReadingOnBusinessDate(db, {
      store_id: storeId,
      cashier_user_id: cashierId,
      business_date: appDate,
    });

    setBusinessDateTime(appDateTime);
    const locked = hasTender || hasXReading;
    setIsTxnLocked(locked);
    if (!locked) {
      setLockReason(null);
    } else if (hasTender && hasXReading) {
      setLockReason('Tender Declaration and X-Reading already saved for this business date.');
    } else if (hasTender) {
      setLockReason('Tender Declaration already saved for this business date.');
    } else {
      setLockReason('X-Reading already saved for this business date.');
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      loadCounterState().catch(console.error);
    }, [loadCounterState]),
  );

  useEffect(() => {
    const render = () =>
      setNowLabel(
        new Date().toLocaleString('en-PH', {
          year: 'numeric',
          month: 'short',
          day: '2-digit',
          hour: 'numeric',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }),
      );
    render();
    const timer = setInterval(render, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <SafeAreaView className="flex-1">
      <View className="flex-1 bg-custom-gray-input">
        <AppHeader
          leftSlot={<MaterialIcons name="menu" size={24} color="white" />}
          rightSlot={
            <Image source={profile} className="h-12 w-12 rounded-full" resizeMode="contain" />
          }
        />

        <View className="px-4 py-3">
          <NewOrdersButton
            disabled={isTxnLocked}
            onPress={() => {
              if (isTxnLocked) return;
              router.push('/(tabs)/counter/select-item');
            }}
          />
          {/* <NewOrdersButton onPress={() => router.push('/(tabs)/counter/receipt')} /> */}
          <Text className="mt-2 text-center text-xs text-gray-500">{`Business Date: ${businessDate || 'N/A'}`}</Text>
          <Text className="mt-1 text-center text-[11px] text-gray-500">{`Current Time: ${nowLabel || '...'}`}</Text>
          {lockReason ? (
            <Text className="mt-2 text-center text-[11px] font-medium text-red-600">
              {lockReason}
            </Text>
          ) : null}
          <Text className="mt-2 text-center text-xs text-gray-500">Total Orders: 0</Text>
        </View>

        <View className="flex-1 items-center justify-center">
          <Text className="text-gray-500">No current orders</Text>
        </View>

        <Pressable className="mx-6 mb-5 rounded-full bg-custom-green py-3">
          <Text className="text-center font-poppins-medium text-xs text-white">BILL NOW</Text>
        </Pressable>
        <NavbarBottom />
      </View>
    </SafeAreaView>
  );
};

export default Counter;
