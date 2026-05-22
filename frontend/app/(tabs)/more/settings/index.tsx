import HeaderName from '@/components/header/HeaderName';
import ModuleTile from '@/components/more/ModuleTile';
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const SettingsMenu = () => {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-custom-gray-input">
      <HeaderName title="Settings" onBack={() => router.back()} />
      <View className="p-4">
        <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
          Preferences
        </Text>
        <View className="flex-row flex-wrap justify-between gap-y-3">
          <ModuleTile
            title="Business"
            subtitle="Store settings"
            icon="store"
            tone="blue"
            onPress={() => router.push('./business-settings')}
          />
          <ModuleTile
            title="Users"
            subtitle="Manage accounts"
            icon="groups"
            tone="green"
            onPress={() => router.push('./users')}
          />
          <ModuleTile
            title="App Info"
            subtitle="Build and DB details"
            icon="info"
            tone="slate"
            onPress={() => router.push('./app-info')}
          />
        </View>
      </View>
    </SafeAreaView>
  );
};

export default SettingsMenu;
