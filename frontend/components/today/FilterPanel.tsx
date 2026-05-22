import React from 'react';
import { Pressable, Text, View } from 'react-native';

export type FilterOption = {
  key: string;
  label: string;
};

type Props = {
  title?: string;
  options: FilterOption[];
  selectedKey: string;
  onSelect: (key: string) => void;
};

const FilterPanel = ({
  title = 'Select Category Filter',
  options,
  selectedKey,
  onSelect,
}: Props) => {
  return (
    <View className="mx-4 mt-4 rounded-lg bg-white px-4 py-4">
      <Text className="mb-3 font-poppins-semibold text-sm text-gray-800">{title}</Text>
      {options.map((option) => {
        const isSelected = option.key === selectedKey;
        return (
          <Pressable
            key={option.key}
            onPress={() => onSelect(option.key)}
            className="mb-3 flex-row items-center"
          >
            <View
              className={`mr-3 h-4 w-4 rounded-full border ${
                isSelected ? 'border-custom-green bg-custom-green' : 'border-gray-300 bg-white'
              }`}
            />
            <Text className="text-xs text-gray-700">{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
};

export default FilterPanel;
