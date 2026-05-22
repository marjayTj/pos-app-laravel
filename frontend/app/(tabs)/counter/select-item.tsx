import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SelectItemScreen from '@/components/counter/SelectItemScreen';

const SelectItem = () => {
  const router = useRouter();
  return (
    <SafeAreaView className="flex-1">
      <View className="flex-1">
        <SelectItemScreen initialTab="add" onBack={() => router.back()} />
      </View>
    </SafeAreaView>
  );
};

export default SelectItem;
