import ReceivedPayment from '@/components/counter/ReceivedPayment';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const ReceivedPaymentScreen = () => {
  const { saleId } = useLocalSearchParams<{ saleId?: string | string[] }>();
  const resolvedSaleId = Array.isArray(saleId) ? saleId[0] : saleId;

  return (
    <SafeAreaView className="flex-1">
      <View className="flex-1 bg-white">
        <ReceivedPayment saleId={resolvedSaleId} />
      </View>
    </SafeAreaView>
  );
};

export default ReceivedPaymentScreen;
