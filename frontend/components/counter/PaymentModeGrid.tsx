import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import { useCounterOrder } from './CounterOrderContext';

type Props = {
  OrderPayload?: string;
};

const PaymentModeGrid = ({ OrderPayload }: Props) => {
  const router = useRouter();
  const { client, updateClient, setPaymentMethod } = useCounterOrder();
  return (
    <View className="mt-4 flex-1 rounded-lg bg-white p-4">
      <View className="mb-4 h-20 flex-row items-center">
        <MaterialIcons name="check-circle" size={24} color="gray" />
        <View className="ml-2 flex-1">
          <Text className="mb-2 ml-2 text-sm text-custom-gray-text">Customer Name</Text>
          <TextInput
            value={client.customerName}
            onChangeText={(customerName) => updateClient({ customerName })}
            placeholder="e.g. Juan Dela Cruz"
            className="h-10 flex-1 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-950"
          />
        </View>
      </View>
      <View className="mb-4 h-20 flex-row items-center">
        <MaterialIcons name="check-circle" size={24} color="gray" />
        <View className="ml-2 flex-1">
          <Text className="mb-2 ml-2 text-sm text-custom-gray-text">Address</Text>
          <TextInput
            value={client.address}
            onChangeText={(address) => updateClient({ address })}
            placeholder="e.g Palanan, Isabela"
            className="h-10 flex-1 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-950"
          />
        </View>
      </View>
      <View className="mb-4 h-20 flex-row items-center">
        <MaterialIcons name="check-circle" size={24} color="gray" />
        <View className="ml-2 flex-1">
          <Text className="mb-2 ml-2 text-sm text-custom-gray-text">
            Taxpayer Identification Number (TIN)
          </Text>
          <TextInput
            value={client.tin}
            onChangeText={(tin) => updateClient({ tin })}
            placeholder="e.g. 113045068"
            className="h-10 flex-1 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-950"
          />
        </View>
      </View>
      <View className="mb-4 h-20 flex-row items-center">
        <MaterialIcons name="check-circle" size={24} color="gray" />
        <View className="ml-2 flex-1">
          <Text className="mb-2 ml-2 text-sm text-custom-gray-text">Business Style</Text>
          <TextInput
            value={client.businessStyle}
            onChangeText={(businessStyle) => {
              updateClient({ businessStyle });
            }}
            placeholder="e.g. Retail Wholesale"
            className="h-10 flex-1 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-950"
          />
        </View>
      </View>
      <Pressable className="mb-3 mt-4 rounded-md bg-custom-green py-3">
        <Text className="text-center font-poppins-medium text-xs text-white">
          SELECT PAYMENT MODE
        </Text>
      </Pressable>

      <View className="flex-row flex-wrap justify-between">
        {[
          { label: 'Cash', icon: 'payments' },
          { label: 'Debit Card', icon: 'credit-card' },
          { label: 'E-Wallet', icon: 'account-balance-wallet' },
          { label: 'Credit Card', icon: 'credit-score' },
        ].map((item) => (
          <Pressable
            onPress={() => {
              setPaymentMethod(item.label);
              router.push({
                pathname: '/(tabs)/counter/payment',
              });
            }}
            key={item.label}
            className="mb-3 w-[48%] items-center justify-center rounded-md border border-green-300 bg-white py-5"
          >
            <MaterialIcons name={item.icon as any} size={20} color="#00B140" />
            <Text className="mt-2 text-xs text-gray-700">{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
};

export default PaymentModeGrid;
