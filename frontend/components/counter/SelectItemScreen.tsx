import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import { useCounterOrder } from '@/components/counter/CounterOrderContext';
import HeaderName from '@/components/header/HeaderName';
import CounterTabs, { type CounterTabKey } from '@/components/counter/CounterTabs';
import ItemSelectRow from '@/components/counter/ItemSelectRow';
import OrderItemRow from '@/components/counter/OrderItemRow';
import BarcodeScannerModal from '@/components/counter/BarcodeScannerModal';
import { ItemsRepo, StoresRepo, getDb } from '@/db';
import { useFocusEffect } from '@react-navigation/native';

type Props = {
  initialTab?: CounterTabKey;
  onBack?: () => void;
};

type StoreItem = {
  id: string;
  name: string;
  barcode: string;
  imageUrl: string;
  price: number;
  costPrice: number;
  stock: number;
};

type StoreItemRow = {
  id: number;
  name: string;
  barcode: string | null;
  image_uri: string | null;
  selling_price: number;
  cost_price: number;
  stock_qty: number;
};

const SelectItemScreen = ({ initialTab = 'add', onBack }: Props) => {
  const { height: screenHeight } = useWindowDimensions();
  const [tab, setTab] = useState<CounterTabKey>(initialTab);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<StoreItem[]>([]);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const router = useRouter();
  const {
    items: orderItems,
    subtotal,
    totalQty,
    addItem,
    increment,
    decrement,
    setQty,
    remove,
  } = useCounterOrder();
  const [editingQtyItemId, setEditingQtyItemId] = useState<string | null>(null);
  const [qtyInput, setQtyInput] = useState('');

  const loadItems = useCallback(async () => {
    const db = await getDb();
    const storeId = await StoresRepo.getDefaultId(db);
    const rows = (await ItemsRepo.listByStore(db, storeId)) as StoreItemRow[];
    const mapped: StoreItem[] = rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      barcode: String(row.barcode ?? ''),
      imageUrl: String(row.image_uri ?? ''),
      price: Number(row.selling_price ?? 0),
      costPrice: Number(row.cost_price ?? 0),
      stock: Number(row.stock_qty ?? 0),
    }));
    setItems(mapped);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadItems().catch(console.error);
    }, [loadItems]),
  );

  const orderQtyById = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of orderItems) {
      map[item.id] = item.qty;
    }
    return map;
  }, [orderItems]);

  useEffect(() => {
    if (!scanFeedback) return;
    const timer = setTimeout(() => setScanFeedback(null), 2500);
    return () => clearTimeout(timer);
  }, [scanFeedback]);

  const onBarcodeScanned = useCallback(
    (barcode: string) => {
      const normalized = barcode.trim().toLowerCase();

      const matchedItem = items.find((item) => item.barcode.trim().toLowerCase() === normalized);
      if (!matchedItem) {
        setScanFeedback({ type: 'error', message: `Barcode ${barcode} not found.` });
        return;
      }

      const currentQty = orderQtyById[matchedItem.id] ?? 0;
      if (matchedItem.stock <= 0 || currentQty >= matchedItem.stock) {
        setScanFeedback({ type: 'error', message: `${matchedItem.name} has no remaining stock.` });
        return;
      }

      addItem(matchedItem);
      setScanFeedback({ type: 'success', message: `${matchedItem.name} added to order.` });
      setIsScannerOpen(false);
      setTab('current');
    },
    [addItem, items, orderQtyById],
  );

  const filteredItems = items.filter((item) => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return true;
    return (
      item.name.toLowerCase().includes(normalizedQuery) ||
      item.barcode.toLowerCase().includes(normalizedQuery)
    );
  });

  const formatPrice = (value: number) => `P${value.toFixed(2)}`;
  const formatQty = (value: number) =>
    Number.isInteger(value) ? String(value) : String(Number(value.toFixed(3)));
  const scannerHeight = Math.max(170, Math.floor(screenHeight * 0.25));
  const editingQtyItem =
    editingQtyItemId == null ? null : orderItems.find((item) => item.id === editingQtyItemId);

  const openQtyEditor = useCallback((itemId: string) => {
    setEditingQtyItemId(itemId);
  }, []);

  useEffect(() => {
    if (!editingQtyItem) {
      setQtyInput('');
      return;
    }
    setQtyInput(formatQty(editingQtyItem.qty));
  }, [editingQtyItem]);

  const applyQtyInput = useCallback(() => {
    if (!editingQtyItem) return;
    const parsed = Number.parseFloat(qtyInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      Alert.alert('Invalid quantity', 'Enter a valid quantity greater than zero.');
      return;
    }
    if (parsed > editingQtyItem.stock) {
      Alert.alert(
        'Invalid quantity',
        `Quantity exceeds available stock (${formatQty(editingQtyItem.stock)}).`,
      );
      return;
    }
    setQty(editingQtyItem.id, parsed);
    setEditingQtyItemId(null);
    setQtyInput('');
  }, [editingQtyItem, qtyInput, setQty]);

  return (
    <View className="flex-1 bg-custom-gray-input">
      <HeaderName title="Sales Entry" onBack={onBack} />
      <CounterTabs active={tab} onChange={setTab} />

      {tab === 'add' ? (
        <FlatList
          className="flex-1"
          data={filteredItems}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <View className="px-4 py-3">
              <View className="flex-row items-center">
                <View className="flex-1 flex-row items-center rounded-full border border-gray-300 bg-white px-3 py-2">
                  <MaterialIcons name="search" size={18} color="#9ca3af" />
                  <TextInput
                    placeholder="Search or enter barcode"
                    placeholderTextColor="#9ca3af"
                    className="ml-2 flex-1 text-sm text-gray-700"
                    value={query}
                    onChangeText={setQuery}
                  />
                  <MaterialIcons name="arrow-forward" size={18} color="#9ca3af" />
                </View>
                <Pressable
                  onPress={() => setIsScannerOpen((prev) => !prev)}
                  className="ml-2 h-10 w-10 items-center justify-center rounded-full border border-custom-green bg-white"
                >
                  <MaterialIcons
                    name={isScannerOpen ? 'close' : 'qr-code-scanner'}
                    size={20}
                    color="#16a34a"
                  />
                </Pressable>
              </View>
              <BarcodeScannerModal
                visible={isScannerOpen}
                height={scannerHeight}
                onClose={() => setIsScannerOpen(false)}
                onScanned={onBarcodeScanned}
              />
              {scanFeedback ? (
                <Text
                  className={`mt-2 text-xs ${
                    scanFeedback.type === 'success' ? 'text-green-700' : 'text-red-600'
                  }`}
                >
                  {scanFeedback.message}
                </Text>
              ) : null}
            </View>
          }
          renderItem={({ item }) => {
            const qty = orderQtyById[item.id] ?? 0;
            return (
              <ItemSelectRow
                name={item.name}
                barcode={item.barcode}
                imageUrl={item.imageUrl}
                price={formatPrice(item.price)}
                stock={item.stock}
                rightLabel={`x${qty}`}
                qty={String(qty)}
                onIncrement={() => (qty === 0 ? addItem(item) : increment(item.id))}
                onDecrement={() => decrement(item.id)}
                onPress={() => addItem(item)}
              />
            );
          }}
        />
      ) : (
        <View className="flex-1">
          <FlatList
            className="flex-1"
            data={orderItems}
            keyExtractor={(item) => item.id}
            contentContainerClassName={orderItems.length === 0 ? 'flex-1' : undefined}
            ListHeaderComponent={
              <View className="px-4 py-3">
                <View className="flex-row items-center justify-between rounded-xl border border-gray-300 bg-white px-3 py-2">
                  <Text className="text-xs text-gray-600">Scan barcode to add more items</Text>
                  <Pressable
                    onPress={() => setIsScannerOpen((prev) => !prev)}
                    className="h-9 w-9 items-center justify-center rounded-full border border-custom-green bg-white"
                  >
                    <MaterialIcons
                      name={isScannerOpen ? 'close' : 'qr-code-scanner'}
                      size={20}
                      color="#16a34a"
                    />
                  </Pressable>
                </View>
                <BarcodeScannerModal
                  visible={isScannerOpen}
                  height={scannerHeight}
                  onClose={() => setIsScannerOpen(false)}
                  onScanned={onBarcodeScanned}
                />
                {scanFeedback ? (
                  <Text
                    className={`mt-2 text-xs ${
                      scanFeedback.type === 'success' ? 'text-green-700' : 'text-red-600'
                    }`}
                  >
                    {scanFeedback.message}
                  </Text>
                ) : null}
              </View>
            }
            ListEmptyComponent={
              <View className="items-center justify-center px-6 py-10">
                <Text className="text-sm text-gray-500">No items in current order.</Text>
              </View>
            }
            renderItem={({ item }) => (
              <OrderItemRow
                name={item.name}
                barcode={item.barcode}
                imageUrl={item.imageUrl}
                qty={formatQty(item.qty)}
                amount={formatPrice(item.price * item.qty)}
                unitPrice={formatPrice(item.price)}
                onIncrement={() => increment(item.id)}
                onDecrement={() => decrement(item.id)}
                onInputQty={() => openQtyEditor(item.id)}
                onRemove={() => remove(item.id)}
              />
            )}
          />

          <View className="border-t border-gray-200 bg-white px-4 py-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs text-gray-500">Total</Text>
              <Text className="font-poppins-medium text-sm text-gray-900">
                {formatPrice(subtotal)}
              </Text>
            </View>
            <Pressable
              onPress={() => router.push('/(tabs)/counter/billing')}
              disabled={orderItems.length === 0}
              className={`mt-3 rounded-full py-3 ${
                orderItems.length === 0 ? 'bg-gray-300' : 'bg-custom-green'
              }`}
            >
              <Text className="text-center font-poppins-medium text-xs text-white">
                BILL NOW{totalQty > 0 ? ` - ${totalQty} ITEMS` : ''}
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      <Modal
        visible={editingQtyItem != null}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingQtyItemId(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/30 px-6">
          <View className="w-full rounded-xl bg-white p-4">
            <Text className="text-sm font-semibold text-gray-900">Input Quantity</Text>
            <Text className="mt-1 text-xs text-gray-600">
              {editingQtyItem
                ? `${editingQtyItem.name} | Stock: ${formatQty(editingQtyItem.stock)}`
                : ''}
            </Text>
            <TextInput
              value={qtyInput}
              onChangeText={setQtyInput}
              keyboardType="decimal-pad"
              autoFocus
              placeholder="Enter qty"
              placeholderTextColor="#9ca3af"
              className="mt-3 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900"
            />
            <View className="mt-4 flex-row justify-end gap-2">
              <Pressable
                onPress={() => setEditingQtyItemId(null)}
                className="rounded-md border border-gray-300 px-3 py-2"
              >
                <Text className="text-xs font-semibold text-gray-700">Cancel</Text>
              </Pressable>
              <Pressable onPress={applyQtyInput} className="rounded-md bg-custom-green px-3 py-2">
                <Text className="text-xs font-semibold text-white">Apply Qty</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default SelectItemScreen;
