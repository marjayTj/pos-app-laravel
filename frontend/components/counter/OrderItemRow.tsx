import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

type Props = {
  name: string;
  barcode?: string | null;
  imageUrl?: string | null;
  qty: string;
  amount: string;
  unitPrice?: string;
  onIncrement?: () => void;
  onDecrement?: () => void;
  onInputQty?: () => void;
  onDiscount?: () => void;
  discountLabel?: string;
  onRemove?: () => void;
};

const OrderItemRow = ({
  name,
  barcode,
  imageUrl,
  qty,
  amount,
  unitPrice,
  onIncrement,
  onDecrement,
  onInputQty,
  onDiscount,
  discountLabel,
  onRemove,
}: Props) => {
  const showQtyControls = Boolean(onIncrement || onDecrement);
  const showActions = Boolean(onInputQty || onDiscount || onRemove || discountLabel);
  const showControls = showQtyControls || showActions;
  const normalizedImageUrl = imageUrl?.trim() ?? '';

  return (
    <View className="border-b border-gray-200 bg-white px-4 py-3">
      <View className="flex-row items-center justify-between">
        <View className="flex-1 flex-row items-center pr-3">
          <View className="mr-3 h-11 w-11 overflow-hidden rounded-lg bg-gray-100">
            {normalizedImageUrl ? (
              <Image
                source={{ uri: normalizedImageUrl }}
                className="h-full w-full"
                resizeMode="cover"
              />
            ) : (
              <View className="h-full w-full items-center justify-center">
                <MaterialIcons name="image-not-supported" size={16} color="#9ca3af" />
              </View>
            )}
          </View>
          <View className="flex-1">
            <Text className="text-sm text-gray-800">{name}</Text>
            {barcode ? (
              <Text className="text-[11px] text-gray-500">{`Barcode: ${barcode}`}</Text>
            ) : null}
            <Text className="mt-1 text-xs text-gray-500">
              {unitPrice ? `${qty} x ${unitPrice}` : `x${qty}`}
            </Text>
          </View>
        </View>
        <Text className="text-sm text-gray-800">{amount}</Text>
      </View>

      {showControls ? (
        <View
          className={`mt-2 ${
            showQtyControls && showActions ? 'flex-row items-center justify-between' : ''
          }`}
        >
          {showQtyControls ? (
            <View className="flex-row items-center">
              <Pressable
                onPress={onDecrement}
                className="h-7 w-7 items-center justify-center rounded-full border border-gray-300"
              >
                <MaterialIcons name="remove" size={16} color="#6b7280" />
              </Pressable>
              <Text className="mx-3 text-xs text-gray-700">{qty}</Text>
              <Pressable
                onPress={onIncrement}
                className="h-7 w-7 items-center justify-center rounded-full border border-gray-300"
              >
                <MaterialIcons name="add" size={16} color="#6b7280" />
              </Pressable>
            </View>
          ) : null}

          {showActions ? (
            <View className={`${showQtyControls ? 'ml-4' : ''} flex-row items-center`}>
              {onInputQty ? (
                <Pressable onPress={onInputQty}>
                  <Text className="text-xs text-custom-green">Input Qty</Text>
                </Pressable>
              ) : null}
              {onDiscount ? (
                <Pressable onPress={onDiscount} className={onInputQty ? 'ml-4' : ''}>
                  <Text className="text-xs text-custom-green">Discount</Text>
                </Pressable>
              ) : null}
              {onRemove ? (
                <Pressable onPress={onRemove} className={onInputQty || onDiscount ? 'ml-4' : ''}>
                  <Text className="text-xs text-red-500">Remove</Text>
                </Pressable>
              ) : null}
              {discountLabel ? (
                <Text
                  className={`text-xs text-gray-500 ${onInputQty || onDiscount || onRemove ? 'ml-4' : ''}`}
                >
                  {discountLabel}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

export default OrderItemRow;
