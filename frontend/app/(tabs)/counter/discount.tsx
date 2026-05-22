import React from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import DiscountModal from '@/components/counter/DiscountModal';
import { SafeAreaView } from 'react-native-safe-area-context';

const Discount = () => {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1">
      <Pressable className="flex-1 bg-black/40" onPress={() => router.back()}>
        <View className="mt-auto rounded-t-2xl bg-white p-4">
          {/* <DiscountModal onClose={() => router.back()} /> */}
        </View>
      </Pressable>
    </SafeAreaView>
  );
};

export default Discount;
