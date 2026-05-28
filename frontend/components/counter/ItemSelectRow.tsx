import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

type Props = {
  name: string;
  barcode?: string;
  imageUrl?: string | null;
  price: string;
  stock: number;
  rightLabel?: string;
  qty: string;
  onPress?: () => void;
  onIncrement?: () => void;
  onDecrement?: () => void;
};

const ItemSelectRow = ({
  name,
  barcode,
  imageUrl,
  price,
  stock,
  rightLabel,
  onPress,
  onIncrement,
  onDecrement,
  qty,
}: Props) => {
  const showControls = Boolean(onIncrement || onDecrement);
  const stockStatus = stock ? 'In Stock' : 'Out of Stock';
  const stockStatusClasses = stock ? 'text-green-700' : 'text-red-700';
  const normalizedImageUrl = imageUrl?.trim() ?? '';

  return (
    <Pressable onPress={onPress} className="border-b border-gray-200 bg-white px-6 py-3">
      <View className="flex-row items-center justify-between">
        <View className="mr-3 flex-1 flex-row items-center">
          <View className="mr-3 h-12 w-12 overflow-hidden rounded-lg bg-gray-100">
            {normalizedImageUrl ? (
              <Image
                source={{ uri: normalizedImageUrl }}
                className="h-full w-full"
                resizeMode="cover"
              />
            ) : (
              <View className="h-full w-full items-center justify-center">
                <MaterialIcons name="image-not-supported" size={18} color="#9ca3af" />
              </View>
            )}
          </View>
          <View className="flex-1">
            <Text className="text-sm font-semibold text-gray-800">{name}</Text>
            {barcode ? (
              <Text className="text-[11px] text-gray-500">{`Barcode: ${barcode}`}</Text>
            ) : null}
            <View className="flex-row gap-3">
              <Text className="text-xs text-gray-500">{price}</Text>
              <Text className="text-xs text-gray-500">{`Stock: ${stock}`}</Text>
            </View>
          </View>
        </View>
        {rightLabel ? (
          <Text className={`rounded px-2 py-0.5 text-xs ${stockStatusClasses}`}>{stockStatus}</Text>
        ) : null}

        {showControls ? (
          <View className="mt-2 flex-row items-center">
            <Pressable
              onPress={onDecrement}
              className="h-7 w-7 items-center justify-center rounded-full border border-gray-300"
            >
              <MaterialIcons name="remove" size={16} color="#6b7280" />
            </Pressable>
            <Text className="mx-3 text-xs font-semibold text-gray-700">{qty}</Text>
            <Pressable
              onPress={onIncrement}
              className="h-7 w-7 items-center justify-center rounded-full border border-gray-300"
            >
              <MaterialIcons name="add" size={16} color="#6b7280" />
            </Pressable>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
};

export default ItemSelectRow;
