import React from 'react';
import { Pressable, Text } from 'react-native';

type Props = {
  onPress?: () => void;
};

const OldReceiptsButton = ({ onPress }: Props) => {
  return (
    <Pressable
      onPress={onPress}
      className="mb-4 mt-4 self-center rounded-full border border-gray-300 bg-white px-6 py-2"
    >
      <Text className="font-poppins-medium text-[11px] text-gray-700">VIEW OLD RECEIPTS</Text>
    </Pressable>
  );
};

export default OldReceiptsButton;
