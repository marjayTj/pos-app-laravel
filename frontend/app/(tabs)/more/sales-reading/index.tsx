import HeaderName from '@/components/header/HeaderName';
import ModuleTile from '@/components/more/ModuleTile';
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const SalesReadingMenu = () => {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-custom-gray-input">
      <HeaderName title="Sales Reading" onBack={() => router.push('/(tabs)/more')} />
      <View className="p-4">
        <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
          Reports & Declarations
        </Text>
        <View className="flex-row flex-wrap justify-between gap-y-3">
          <ModuleTile
            title="Tender"
            subtitle="Cash declaration"
            icon="point-of-sale"
            tone="green"
            onPress={() => router.push('./tender-declaration')}
          />
          <ModuleTile
            title="X-Reading"
            subtitle="Mid-shift"
            icon="receipt-long"
            tone="blue"
            onPress={() => router.push('./x-reading')}
          />
          <ModuleTile
            title="Z-Reading"
            subtitle="Day close"
            icon="fact-check"
            tone="orange"
            onPress={() => router.push('./z-reading')}
          />
          <ModuleTile
            title="Receipts"
            subtitle="Reading history"
            icon="description"
            tone="slate"
            onPress={() => router.push('./receipts')}
          />
        </View>
      </View>
    </SafeAreaView>
  );
};

export default SalesReadingMenu;
