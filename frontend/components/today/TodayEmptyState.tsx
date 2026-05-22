import React from 'react';
import { Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

type Props = {
  title?: string;
  subtitle?: string;
};

const TodayEmptyState = ({
  title = 'No Transactions Today',
  subtitle = 'Start selling to see receipts here.',
}: Props) => {
  return (
    <View className="flex-1 items-center justify-center px-6 py-10">
      <View className="mb-3 h-14 w-14 items-center justify-center rounded-full border border-gray-200 bg-white">
        <MaterialIcons name="fingerprint" size={26} color="#6b7280" />
      </View>
      <Text className="font-poppins-medium text-sm text-gray-700">{title}</Text>
      <Text className="mt-1 text-center text-xs text-gray-500">{subtitle}</Text>
    </View>
  );
};

export default TodayEmptyState;
