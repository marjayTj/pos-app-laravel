import React from 'react';
import { Text, Pressable, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

type Props = {
  title: string;
  value: string;
  onPress?: () => void;
  showChevron?: boolean;
};

const SummaryRow = ({ title, value, onPress, showChevron = true }: Props) => {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className="border-b border-gray-200 bg-white px-4 py-2"
    >
      <View className="mb-2 flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          <Text className="font-poppins text-xs uppercase tracking-wide text-gray-400">
            {title}
          </Text>
          <Text className="font-poppins-medium text-lg text-gray-900">{value}</Text>
        </View>
        {showChevron ? <MaterialIcons name="chevron-right" size={22} color="#6b7280" /> : null}
      </View>
    </Pressable>
  );
};

export default SummaryRow;
