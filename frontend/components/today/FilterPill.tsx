import React from 'react';
import { Pressable, Text } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

type Props = {
  label: string;
  onPress?: () => void;
};

const FilterPill = ({ label, onPress }: Props) => {
  return (
    <Pressable
      onPress={onPress}
      className="absolute bottom-24 right-4 flex-row items-center rounded-full bg-custom-green px-4 py-2"
    >
      <MaterialIcons name="filter-alt" size={16} color="white" />
      <Text className="ml-2 font-poppins-medium text-xs text-white">{label}</Text>
    </Pressable>
  );
};

export default FilterPill;
