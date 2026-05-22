import React from 'react';
import { View } from 'react-native';
import CounterHeader from '@/components/header/HeaderName';
import CashPaymentForm from '@/components/counter/CashPaymentForm';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';

const CashPayment = () => {
  const router = useRouter();
  const { payload, paymentMethod } = useLocalSearchParams<{
    payload?: string;
    paymentMethod?: string;
  }>();
  const decodedPayload = payload ? JSON.parse(decodeURIComponent(String(payload))) : null;
  const next = { ...decodedPayload, paymentMethod };
  return (
    <SafeAreaView className="flex-1">
      <View className="flex-1 bg-custom-gray-input">
        <CounterHeader title="Cash" onBack={() => router.back()} />
        <CashPaymentForm />
      </View>
    </SafeAreaView>
  );
};

export default CashPayment;
