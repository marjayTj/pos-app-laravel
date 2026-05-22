import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import { useCounterOrder } from './CounterOrderContext';

const ReceiptView = () => {
  const router = useRouter();
  const { clear } = useCounterOrder();
  return (
    <View className="flex-1 bg-white">
      <View className="flex-row items-center justify-between border-b border-gray-200 px-4 py-3">
        <Pressable
          onPress={() => {
            clear();
            router.push('/(tabs)/counter');
          }}
        >
          <MaterialIcons name="arrow-back-ios" size={18} color="#6b7280" />
        </Pressable>

        <View className="flex-row items-center">
          <MaterialIcons name="print" size={18} color="#6b7280" />
          <MaterialIcons name="share" size={18} color="#6b7280" style={{ marginLeft: 10 }} />
          <MaterialIcons name="more-vert" size={18} color="#6b7280" style={{ marginLeft: 10 }} />
        </View>
      </View>

      <ScrollView contentContainerClassName="px-6 py-4">
        <Pressable className="self-end rounded-full bg-custom-green px-4 py-2">
          <Text className="font-poppins-medium text-xs text-white">Return</Text>
        </Pressable>

        <Text className="mt-4 text-center font-poppins-semibold text-lg text-gray-900">
          Grocerry Store
        </Text>
        <Text className="mt-1 text-center text-xs text-gray-500">+639267872851</Text>
        <Text className="text-center text-xs text-gray-500">Marjor Bumolod</Text>

        <View className="mt-4 items-center">
          <Text className="text-xs text-gray-500">TSEQ#1 - 1-01</Text>
          <Text className="text-[10px] text-gray-400">25 Nov 2023 - 2:20 PM</Text>
        </View>
      </ScrollView>

      <View className="border-t border-gray-200 px-6 py-3">
        <Pressable className="rounded-full bg-red-500 py-2">
          <Text className="text-center font-poppins-medium text-xs text-white">
            Void Transaction
          </Text>
        </Pressable>
      </View>
    </View>
  );
};

export default ReceiptView;
