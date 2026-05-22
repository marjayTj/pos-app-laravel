import React from 'react';
import { View } from 'react-native';
import CounterHeader from '@/components/header/HeaderName';
import PaymentModeGrid from '@/components/counter/PaymentModeGrid';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';

const CustomerDetails = () => {
  const router = useRouter();
  const { payload } = useLocalSearchParams<{ payload?: string }>();

  return (
    <SafeAreaView className="flex-1">
      <View className="flex-1 bg-custom-gray-input">
        <CounterHeader title="Customer Details (Optional)" onBack={() => router.back()} />
        {/* <PaymentModeGrid OrderPayload={payload} /> */}
        <PaymentModeGrid />
      </View>
    </SafeAreaView>
  );
};

export default CustomerDetails;
