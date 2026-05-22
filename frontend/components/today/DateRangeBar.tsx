import React from 'react';
import { Text, View } from 'react-native';

type Props = {
  fromLabel: string;
  toLabel: string;
};

const DateRangeBar = ({ fromLabel, toLabel }: Props) => {
  return (
    <View className="bg-white px-4 py-2">
      <View className="flex-row items-center">
        <View className="mr-2 flex-1 rounded-md bg-custom-green px-3 py-2">
          <Text className="text-[10px] uppercase text-green-100">From</Text>
          <Text className="font-poppins-medium text-xs text-white">{fromLabel}</Text>
        </View>
        <View className="ml-2 flex-1 rounded-md bg-custom-green px-3 py-2">
          <Text className="text-[10px] uppercase text-green-100">To</Text>
          <Text className="font-poppins-medium text-xs text-white">{toLabel}</Text>
        </View>
      </View>
    </View>
  );
};

export default DateRangeBar;
