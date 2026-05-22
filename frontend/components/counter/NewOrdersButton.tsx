import React from 'react';
import { Pressable, Text } from 'react-native';

type Props = {
  onPress?: () => void;
  disabled?: boolean;
};

const NewOrdersButton = ({ onPress, disabled = false }: Props) => {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className={`self-center rounded-full border px-5 py-2 ${
        disabled ? 'border-gray-200 bg-gray-100' : 'border-gray-300 bg-white'
      }`}
    >
      <Text
        className={`font-poppins-medium text-[11px] ${disabled ? 'text-gray-400' : 'text-gray-700'}`}
      >
        NEW ORDERS
      </Text>
    </Pressable>
  );
};

export default NewOrdersButton;
