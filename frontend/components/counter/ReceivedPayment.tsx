import React from 'react';
import { Pressable, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import { useCounterOrder } from './CounterOrderContext';

type Props = {
  saleId?: string;
};

const ReceivedPayment = ({ saleId }: Props) => {
  const router = useRouter();
  const { clear, resetPayment, netTotal } = useCounterOrder();
  return (
    <View className="flex-1 items-center justify-center px-6">
      <View className="h-10 w-10 items-center justify-center rounded-full bg-custom-green">
        <MaterialIcons name="check" size={20} color="white" />
      </View>
      <Text className="mt-3 font-poppins-semibold text-lg text-gray-900">
        {`₱${netTotal ?? 0}`}
      </Text>

      <View className="mt-6 w-full">
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/(tabs)/counter/receipt',
              params: saleId ? { saleId } : undefined,
            })
          }
          className="rounded-full bg-custom-green py-3"
        >
          <Text className="text-center font-poppins-medium text-xs text-white">
            VIEW / SEND RECEIPT
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            clear();
            resetPayment();
            router.push('/(tabs)/counter');
          }}
          className="mt-3 rounded-full border border-gray-300 py-3"
        >
          <Text className="text-center font-poppins-medium text-xs text-gray-700">
            NEW SALE / DASHBOARD
          </Text>
        </Pressable>
      </View>
    </View>
  );
};

export default ReceivedPayment;
