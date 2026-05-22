import HeaderName from '@/components/header/HeaderName';
import { StoresRepo, getDb } from '@/db';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const toNumber = (value: string, fallback = 0) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const BusinessSettingsScreen = () => {
  const router = useRouter();
  const [storeId, setStoreId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [tin, setTin] = useState('');
  const [phone, setPhone] = useState('');
  const [vatRate, setVatRate] = useState('0');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadStore = useCallback(async () => {
    setIsLoading(true);
    try {
      const db = await getDb();
      const defaultStoreId = await StoresRepo.getDefaultId(db);
      const store = await StoresRepo.getById(db, defaultStoreId);
      if (!store) return;

      setStoreId(defaultStoreId);
      setName(store.name ?? '');
      setAddress(store.address ?? '');
      setTin(store.tin ?? '');
      setPhone(store.phone ?? '');
      setVatRate(String(Number(store.vat_rate ?? 0)));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStore().catch(console.error);
    }, [loadStore]),
  );

  const handleSave = () => {
    if (isSaving || !storeId || !name.trim()) return;
    setIsSaving(true);
    setNotice(null);

    (async () => {
      const db = await getDb();
      await StoresRepo.update(db, storeId, {
        name: name.trim(),
        address: address.trim() || undefined,
        tin: tin.trim() || undefined,
        phone: phone.trim() || undefined,
        vat_rate: toNumber(vatRate, 0),
      });
      setNotice('Business settings saved.');
      await loadStore();
    })()
      .catch((error) => {
        console.error(error);
        setNotice('Failed to save business settings.');
      })
      .finally(() => setIsSaving(false));
  };

  return (
    <SafeAreaView className="flex-1 bg-custom-gray-input">
      <HeaderName title="Business Settings" onBack={() => router.back()} />

      <ScrollView className="flex-1 px-4 py-3">
        <View className="rounded-xl border border-gray-200 bg-white p-3">
          <Text className="mb-1 text-[11px] font-semibold uppercase text-gray-500">Store Name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
            placeholder="Store name"
            placeholderTextColor="#94a3b8"
          />

          <Text className="mb-1 mt-2 text-[11px] font-semibold uppercase text-gray-500">
            Address
          </Text>
          <TextInput
            value={address}
            onChangeText={setAddress}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
            placeholder="Store address"
            placeholderTextColor="#94a3b8"
          />

          <Text className="mb-1 mt-2 text-[11px] font-semibold uppercase text-gray-500">TIN</Text>
          <TextInput
            value={tin}
            onChangeText={setTin}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
            placeholder="Tax identification number"
            placeholderTextColor="#94a3b8"
          />

          <Text className="mb-1 mt-2 text-[11px] font-semibold uppercase text-gray-500">Phone</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
            placeholder="Store phone"
            placeholderTextColor="#94a3b8"
          />

          <Text className="mb-1 mt-2 text-[11px] font-semibold uppercase text-gray-500">
            VAT Rate (e.g. 0.12)
          </Text>
          <TextInput
            value={vatRate}
            onChangeText={setVatRate}
            keyboardType="decimal-pad"
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900"
            placeholder="0.12"
            placeholderTextColor="#94a3b8"
          />

          {notice ? (
            <View className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2">
              <Text className="text-[11px] font-medium text-blue-800">{notice}</Text>
            </View>
          ) : null}

          <View className="mt-3 flex-row gap-2">
            <Pressable
              onPress={() => loadStore().catch(console.error)}
              disabled={isLoading}
              className={`flex-1 rounded-lg py-2.5 ${isLoading ? 'bg-gray-300' : 'bg-gray-600'}`}
            >
              <Text className="text-center text-xs font-semibold text-white">
                {isLoading ? 'Loading...' : 'Refresh'}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleSave}
              disabled={isSaving || !name.trim()}
              className={`flex-1 rounded-lg py-2.5 ${
                isSaving || !name.trim() ? 'bg-gray-300' : 'bg-custom-green'
              }`}
            >
              <Text className="text-center text-xs font-semibold text-white">
                {isSaving ? 'Saving...' : 'Save Settings'}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default BusinessSettingsScreen;
