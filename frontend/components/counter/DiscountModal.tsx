import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

type Props = {
  value: string;
  isPercent: boolean;
  onChangeValue: (v: string) => void;
  onTogglePercent: () => void;
  onClose?: () => void;
  onSave?: () => void;
};

const DiscountModal = ({
  onClose,
  value,
  isPercent,
  onChangeValue,
  onTogglePercent,
  onSave,
}: Props) => {
  return (
    <View>
      <Text className="mb-4 font-poppins-semibold text-sm text-gray-800">DISCOUNT</Text>

      <View className="rounded-md border border-gray-200 bg-white p-3">
        <Text className="text-xs text-gray-500">SELECT OR ENTER DISCOUNT VALUE</Text>
        <TextInput
          value={value}
          onChangeText={onChangeValue}
          keyboardType="numeric"
          className="mt-3 h-10 rounded-md bg-gray-100 px-3 text-sm"
        />

        <Pressable onPress={onTogglePercent} className="mt-3 flex-row items-center">
          <View
            className={`mr-2 h-5 w-5 rounded border ${isPercent ? 'bg-custom-green' : 'bg-white'}`}
          />
          <Text className="text-xs text-gray-500">%</Text>
        </Pressable>
      </View>

      <View className="mt-4 flex-row justify-between">
        <Pressable onPress={onClose} className="rounded-full bg-gray-200 px-6 py-2">
          <Text className="font-poppins-medium text-xs text-gray-700">CLOSE</Text>
        </Pressable>
        <Pressable onPress={onSave} className="rounded-full bg-custom-green px-6 py-2">
          <Text className="font-poppins-medium text-xs text-white">SAVE</Text>
        </Pressable>
      </View>
    </View>
  );
};

export default DiscountModal;
