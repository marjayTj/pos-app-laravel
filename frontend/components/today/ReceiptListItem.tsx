import React from 'react';
import { Pressable, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

type Props = {
  code: string;
  customer: string;
  time: string;
  amount: string;
  onPress?: () => void;
};

const ReceiptListItem = ({ code, customer, time, amount, onPress }: Props) => {
  return (
    <Pressable onPress={onPress} className="border-b border-gray-200 bg-white px-3 py-3">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center">
          <View className="mr-3 h-9 w-9 items-center justify-center rounded-full border border-gray-300 bg-white">
            <MaterialIcons name="receipt-long" size={18} color="#6b7280" />
          </View>
          <View>
            <Text className="font-poppins-medium text-sm text-gray-900">{code}</Text>
            <Text className="text-xs text-gray-500">{customer}</Text>
            <Text className="text-[10px] text-gray-400">{time}</Text>
          </View>
        </View>
        <Text className="font-poppins-medium text-sm text-gray-900">{amount}</Text>
      </View>
    </Pressable>
  );
};

export default ReceiptListItem;
