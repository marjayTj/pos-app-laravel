import React from 'react';
import { Pressable, Text, View } from 'react-native';

type Props = {
  subtotal: string;
  discount: string;
  total: string;
  itemsCount?: number;
  unitsCount?: number;
  onAddDiscount?: () => void;
};

const SummaryCard = ({
  subtotal,
  discount,
  total,
  itemsCount,
  unitsCount,
  onAddDiscount,
}: Props) => {
  return (
    <View className="mx-4 mb-4 rounded-lg border border-gray-200 bg-white p-4">
      <View className="flex-row justify-between">
        <Text className="text-xs text-gray-500">Subtotal</Text>
        <Text className="text-xs text-gray-700">{subtotal}</Text>
      </View>
      <View className="mt-2 flex-row justify-between">
        <Text className="text-xs text-gray-500">Discount ({discount})</Text>
        <Text className="text-xs text-gray-700">-{discount}</Text>
      </View>
      <View className="mt-2 flex-row justify-between">
        <Text className="text-xs text-gray-500">Grand Total</Text>
        <Text className="font-poppins-medium text-xs text-gray-800">{total}</Text>
      </View>
      <View className="mt-3 flex-row items-center justify-between">
        <View className="flex-row items-center">
          <Pressable onPress={onAddDiscount}>
            <Text className="text-[11px] text-custom-green">ADD DISCOUNT</Text>
          </Pressable>
        </View>
        <Text className="text-[11px] text-gray-500">
          {itemsCount ?? 0} ITEM | {unitsCount ?? 0} UNITS
        </Text>
      </View>
    </View>
  );
};

export default SummaryCard;
