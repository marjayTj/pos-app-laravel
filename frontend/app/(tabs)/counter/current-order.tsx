import React from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import SelectItemScreen from '@/components/counter/SelectItemScreen';

const CurrentOrder = () => {
  const router = useRouter();
  return (
    <SafeAreaView className="flex-1">
      <View className="flex-1">
        <SelectItemScreen initialTab="current" onBack={() => router.back()} />
      </View>
    </SafeAreaView>
  );
};

export default CurrentOrder;
