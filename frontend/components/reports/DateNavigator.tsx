import React from 'react';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, Text, View } from 'react-native';

type Props = {
  date: Date;
  onPrev: () => void;
  onNext: () => void;
  labelPrefix?: string;
};

const DateNavigator = ({ date, onPrev, onNext, labelPrefix = 'Today' }: Props) => {
  const label = date.toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'short',
  });
  const today = new Date();
  const isToday =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();
  const prefix = isToday ? labelPrefix : '';

  return (
    <View className="flex-row items-center justify-between border-b border-gray-200 bg-white px-4 py-2">
      <Pressable onPress={onPrev} className="h-9 w-9 items-center justify-center rounded-full">
        <MaterialIcons name="chevron-left" size={24} color="#6b7280" />
      </Pressable>

      <View className="flex-row items-center">
        <MaterialIcons name="calendar-today" size={18} color="#6b7280" />
        <Text className="ml-2 font-poppins-medium text-sm text-gray-700">
          {prefix ? `${prefix}: ` : ''}
          {label}
        </Text>
      </View>
      <Pressable onPress={onNext} className="h-9 w-9 items-center justify-center rounded-full">
        <MaterialIcons name="chevron-right" size={24} color="#6b7280" />
      </Pressable>
    </View>
  );
};

export default DateNavigator;
