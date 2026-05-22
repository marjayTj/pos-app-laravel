import React from 'react';
import { Pressable, Text, View } from 'react-native';

export type CounterTabKey = 'current' | 'add';

type Props = {
  active: CounterTabKey;
  onChange: (tab: CounterTabKey) => void;
};

const CounterTabs = ({ active, onChange }: Props) => {
  const isCurrent = active === 'current';
  const isAdd = active === 'add';

  return (
    <View className="flex-row bg-white px-4 pt-3">
      <Pressable
        onPress={() => onChange('current')}
        className={`mr-6 pb-2 ${isCurrent ? 'border-b-2 border-custom-green' : ''}`}
      >
        <Text className={isCurrent ? 'font-poppins-medium text-custom-green' : 'text-gray-600'}>
          Current Order
        </Text>
      </Pressable>

      <Pressable
        onPress={() => onChange('add')}
        className={`pb-2 ${isAdd ? 'border-b-2 border-custom-green' : ''}`}
      >
        <Text className={isAdd ? 'font-poppins-medium text-custom-green' : 'text-gray-600'}>
          Add Item
        </Text>
      </Pressable>
    </View>
  );
};

export default CounterTabs;
