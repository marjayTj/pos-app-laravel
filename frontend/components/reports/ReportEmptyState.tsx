import React from 'react';
import { Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

type Props = {
  title?: string;
  subtitle?: string;
};

const ReportEmptyState = ({
  title = 'No Reports Yet',
  subtitle = 'Pick a date to view sales and stock summaries',
}: Props) => {
  return (
    <View className="items-center justify-center px-6 py-12">
      <View className="mb-3 h-12 w-12 items-center justify-center rounded-full bg-gray-100">
        <MaterialIcons name="inbox" size={24} color="#6b7280" />
      </View>
      <Text className="font-poppins-medium text-base text-gray-800">{title}</Text>
      <Text className="mt-1 text-center text-sm text-gray-500">{subtitle}</Text>
    </View>
  );
};

export default ReportEmptyState;
