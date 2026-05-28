import HeaderName from '@/components/header/HeaderName';
import { API_BASE_URL } from '@/db/api';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const AppInfoScreen = () => {
  const router = useRouter();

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
          <Text className="mt-1 text-xs text-gray-700">Database: Laravel API / MySQL</Text>
        </View>

        <View className="rounded-xl border border-gray-200 bg-white p-3">
          <Text className="mb-1 text-xs font-semibold uppercase text-gray-500">Backend</Text>
          <Text className="text-[11px] leading-4 text-gray-600">{API_BASE_URL}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default AppInfoScreen;
