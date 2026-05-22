import HeaderName from '@/components/header/HeaderName';
import ModuleTile from '@/components/more/ModuleTile';
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const InventoryMenu = () => {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-custom-gray-input">
      <HeaderName title="Inventory" onBack={() => router.back()} />
      <View className="p-4">
        <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
          Inventory Tools
        </Text>
        <View className="flex-row flex-wrap justify-between gap-y-3">
          <ModuleTile
            title="Incoming"
            subtitle="Add stock"
            icon="south-west"
            tone="green"
            onPress={() => router.push('./incoming-items')}
          />
          <ModuleTile
            title="Outgoing"
            subtitle="Deduct stock"
            icon="north-east"
            tone="orange"
            onPress={() => router.push('./outgoing-items')}
          />
          <ModuleTile
            title="Stock Moves"
            subtitle="Movement log"
            icon="sync-alt"
            tone="blue"
            onPress={() => router.push('./stock-movement')}
          />
        </View>
      </View>
    </SafeAreaView>
  );
};

export default InventoryMenu;
