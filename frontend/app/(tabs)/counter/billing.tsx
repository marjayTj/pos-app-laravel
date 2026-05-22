import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import AppHeader from '@/components/header/AppHeader';
import OrderItemRow from '@/components/counter/OrderItemRow';
import SummaryCard from '@/components/counter/SummaryCard';
import DiscountModal from '@/components/counter/DiscountModal';
import { type Discount, useCounterOrder } from '@/components/counter/CounterOrderContext';

type DiscountTarget = { mode: 'order' } | { mode: 'item'; itemId: string } | null;

const computeDiscountAmount = (lineTotal: number, lineDiscount?: Discount | null) => {
  if (!lineDiscount) return 0;
  const raw =
    lineDiscount.type === 'percent'
      ? lineTotal * (Number(lineDiscount.value ?? 0) / 100)
      : Number(lineDiscount.value ?? 0);
  return Math.min(Math.max(raw, 0), lineTotal);
};

const Billing = () => {
  const router = useRouter();
  const {
    items,
    discount,
    setDiscount,
    setItemDiscount,
    netTotal,
    subtotal,
    totalQty,
    totalDiscount,
    clear,
  } = useCounterOrder();
  const [discountTarget, setDiscountTarget] = useState<DiscountTarget>(null);
  const [discountInput, setDiscountInput] = useState('');
  const [isPercent, setIsPercent] = useState(false);

  const selectedItem = useMemo(() => {
    if (!discountTarget || discountTarget.mode !== 'item') return null;
    return items.find((item) => item.id === discountTarget.itemId) ?? null;
  }, [discountTarget, items]);

  const formatPrice = (value: number) => `P${value.toFixed(2)}`;
  const formatQty = (value: number) =>
    Number.isInteger(value) ? String(value) : String(Number(value.toFixed(3)));

  const openOrderDiscount = () => {
    setDiscountTarget({ mode: 'order' });
    setDiscountInput(discount.value > 0 ? String(discount.value) : '');
    setIsPercent(discount.type === 'percent');
  };

  const openItemDiscount = (itemId: string) => {
    const item = items.find((entry) => entry.id === itemId);
    const lineDiscount = item?.discount ?? null;
    setDiscountTarget({ mode: 'item', itemId });
    setDiscountInput(lineDiscount?.value ? String(lineDiscount.value) : '');
    setIsPercent(lineDiscount?.type === 'percent');
  };

  const closeDiscount = () => {
    setDiscountTarget(null);
    setDiscountInput('');
    setIsPercent(false);
  };

  const saveDiscount = () => {
    if (!discountTarget) return;
    const parsed = Number.parseFloat(discountInput);
    const safeValue = Number.isFinite(parsed) ? Math.max(parsed, 0) : 0;
    const nextDiscount: Discount | null =
      safeValue > 0 ? { type: isPercent ? 'percent' : 'amount', value: safeValue } : null;

    if (discountTarget.mode === 'order') {
      setDiscount(nextDiscount ?? { type: 'amount', value: 0 });
      closeDiscount();
      return;
    }

    const itemId = discountTarget.itemId;
    if (!items.some((item) => item.id === itemId)) {
      closeDiscount();
      return;
    }

    setItemDiscount(itemId, nextDiscount);
    closeDiscount();
  };

  return (
    <SafeAreaView className="flex-1">
      <View className="flex-1 bg-custom-gray-input">
        <AppHeader
          leftSlot={<MaterialIcons name="menu" size={24} color="white" />}
          rightSlot={<MaterialIcons name="person" size={20} color="white" />}
        />

        <ScrollView className="flex-1 bg-white">
          {items.map((item) => {
            const lineTotal = item.price * item.qty;
            const lineDiscountAmount = computeDiscountAmount(lineTotal, item.discount ?? null);
            const lineNetTotal = Math.max(lineTotal - lineDiscountAmount, 0);
            return (
              <OrderItemRow
                key={item.id}
                name={item.name}
                barcode={item.barcode}
                imageUrl={item.imageUrl}
                qty={formatQty(item.qty)}
                amount={formatPrice(lineNetTotal)}
                unitPrice={formatPrice(item.price)}
                onDiscount={() => openItemDiscount(item.id)}
                discountLabel={
                  lineDiscountAmount > 0
                    ? `-${formatPrice(lineDiscountAmount)} discount`
                    : undefined
                }
              />
            );
          })}

          <Pressable
            onPress={() => router.push('/(tabs)/counter/select-item')}
            className="mx-6 my-4 rounded-full border border-gray-300 bg-white py-2"
          >
            <Text className="text-center font-poppins-medium text-[11px] text-gray-700">
              + ADD NEW ITEM
            </Text>
          </Pressable>

          <SummaryCard
            subtotal={formatPrice(subtotal)}
            discount={formatPrice(totalDiscount)}
            total={formatPrice(netTotal)}
            itemsCount={items.length}
            unitsCount={Number.isInteger(totalQty) ? totalQty : Number(totalQty.toFixed(3))}
            onAddDiscount={openOrderDiscount}
          />
        </ScrollView>

        <Pressable
          onPress={() =>
            router.push({
              pathname: '/(tabs)/counter/customer-details',
            })
          }
          className="mx-6 mt-4 rounded-full bg-custom-green py-3"
        >
          <Text className="text-center font-poppins-medium text-xs text-white">CHARGE</Text>
        </Pressable>

        <Pressable onPress={clear} className="mx-6 mb-5 mt-3 rounded-full bg-red-500 py-3">
          <Text className="text-center font-poppins-medium text-xs text-white">CLEAR</Text>
        </Pressable>

        {discountTarget ? (
          <Pressable className="absolute inset-0 bg-black/40" onPress={closeDiscount}>
            <Pressable className="mt-auto rounded-t-2xl bg-white p-4" onPress={() => {}}>
              <DiscountModal
                value={discountInput}
                isPercent={isPercent}
                onChangeValue={setDiscountInput}
                onTogglePercent={() => setIsPercent((prev) => !prev)}
                onClose={closeDiscount}
                onSave={saveDiscount}
              />
              {selectedItem ? (
                <Text className="mt-2 text-center text-[11px] text-gray-500">{`Apply discount to: ${selectedItem.name}`}</Text>
              ) : null}
            </Pressable>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
  );
};

export default Billing;
