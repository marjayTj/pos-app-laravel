import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

type Props = {
  title?: string;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
};
const ReceiptsHeader = ({ title = 'Receipts', onBack, rightSlot }: Props) => {
  return (
    <View className="flex-row items-center justify-between border-b border-gray-200 bg-white px-4 py-3">
      <View className="flex-row items-center">
        <Pressable
          onPress={onBack}
          className="mr-2 h-8 w-8 items-center justify-center rounded-full"
        >
          <MaterialIcons name="arrow-back-ios" size={18} color="#6b7280" />
        </Pressable>
        <Text className="font-poppins-semibold text-base text-gray-900">{title}</Text>
      </View>
      <View className="flex-row items-center">{rightSlot}</View>
    </View>
  );
};

export default ReceiptsHeader;
