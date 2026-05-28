import {
  FlatList,
  Image,
  Pressable,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { ItemsRepo, StoresRepo, getDb } from '@/db';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

type ItemRecord = {
  id: number;
  categoryId: number;
  ItemName: string;
  barcode: string;
  stock: number;
  minStock: number | null;
  maxStock: number | null;
  expirationDate: string;
  price: number;
  costPrice: number;
  category: string;
  imageUri: string;
  sellBy: 'unit' | 'fraction';
  fractionUnit: string;
};

type ItemListRow = {
  id: number;
  category_id: number;
  name: string;
  barcode: string | null;
  stock_qty: number;
  min_stock: number | null;
  max_stock: number | null;
  expiration_date: string | null;
  selling_price: number;
  cost_price: number;
  sell_by: 'unit' | 'fraction';
  fraction_unit: string | null;
  category_name: string;
  image_uri: string | null;
};

const ItemRow = () => {
  const { width } = useWindowDimensions();
  const CONTAINER_HORIZONTAL_PADDING = 32;
  const GRID_GAP = 8;
  const CARD_WIDTH = 150;
  const availableWidth = Math.max(width - CONTAINER_HORIZONTAL_PADDING, CARD_WIDTH);
  const NUM_COLUMNS = Math.max(
    1,
    Math.floor((availableWidth + GRID_GAP) / (CARD_WIDTH + GRID_GAP)),
  );
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const router = useRouter();

  const loadItems = useCallback(async () => {
    const db = await getDb();
    const storeId = await StoresRepo.getDefaultId(db);
    const rows = (await ItemsRepo.listByStore(db, storeId)) as ItemListRow[];
    const mapped: ItemRecord[] = rows.map((row) => ({
      id: Number(row.id),
      categoryId: Number(row.category_id),
      ItemName: String(row.name),
      barcode: String(row.barcode ?? ''),
      stock: Number(row.stock_qty ?? 0),
      minStock: row.min_stock == null ? null : Number(row.min_stock),
      maxStock: row.max_stock == null ? null : Number(row.max_stock),
      expirationDate: String(row.expiration_date ?? ''),
      price: Number(row.selling_price ?? 0),
      costPrice: Number(row.cost_price ?? 0),
      category: String(row.category_name ?? ''),
      imageUri: String(row.image_uri ?? ''),
      sellBy: row.sell_by,
      fractionUnit: String(row.fraction_unit ?? ''),
    }));
    setItems(mapped);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadItems().catch(console.error);
    }, [loadItems]),
  );

  const categories = useMemo(() => {
    const unique = Array.from(new Set(items.map((item) => item.category.trim()).filter(Boolean)));
    return ['All', ...unique];
  }, [items]);

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesQuery =
        item.ItemName.toLowerCase().includes(normalizedQuery) ||
        item.barcode.toLowerCase().includes(normalizedQuery);
      const matchesCategory =
        selectedCategory === 'All' ||
        item.category.toLowerCase() === selectedCategory.toLowerCase();
      return matchesQuery && matchesCategory;
    });
  }, [items, query, selectedCategory]);

  return (
    <View className="flex w-full p-4">
      <View className="mb-3 flex-row items-center rounded-full border border-gray-300 bg-white px-3 py-2">
        <MaterialIcons name="search" size={18} color="#9ca3af" />
        <TextInput
          placeholder="Search Item"
          placeholderTextColor="#9ca3af"
          className="ml-2 flex-1 text-sm text-gray-700"
          value={query}
          onChangeText={setQuery}
        />
        <MaterialIcons name="arrow-forward" size={18} color="#9ca3af" />
      </View>

      <FlatList
        data={categories}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item}
        className="mb-3"
        ItemSeparatorComponent={() => <View className="w-2" />}
        renderItem={({ item }) => {
          const isActive = item === selectedCategory;
          return (
            <Pressable
              onPress={() => setSelectedCategory(item)}
              className={`rounded-full border px-4 py-1.5 ${
                isActive ? 'border-custom-green bg-custom-green' : 'border-gray-300 bg-white'
              }`}
            >
              <Text className={`text-lg ${isActive ? 'text-white' : 'text-gray-700'}`}>{item}</Text>
            </Pressable>
          );
        }}
      />

      <FlatList
        key={`items-grid-${NUM_COLUMNS}`}
        data={filteredItems}
        numColumns={NUM_COLUMNS}
        showsVerticalScrollIndicator={false}
        keyExtractor={(item) => String(item.id)}
        columnWrapperStyle={
          NUM_COLUMNS > 1 ? { justifyContent: 'flex-start', marginBottom: GRID_GAP } : undefined
        }
        contentContainerStyle={{ paddingBottom: 8 }}
        renderItem={({ item, index }) => {
          const isEndOfRow = (index + 1) % NUM_COLUMNS === 0;
          const imageUri = item.imageUri.trim();
          return (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/(tabs)/items/addItem',
                  params: { itemId: String(item.id) },
                })
              }
              style={{
                width: CARD_WIDTH,
                marginRight: NUM_COLUMNS > 1 && !isEndOfRow ? GRID_GAP : 0,
                marginBottom: NUM_COLUMNS === 1 ? GRID_GAP : 0,
              }}
            >
              <View className="rounded-xl bg-white p-4">
                <View className="flex items-center justify-center gap-2 text-center">
                  {imageUri ? (
                    <Image source={{ uri: imageUri }} resizeMode="contain" className="h-20 w-20" />
                  ) : (
                    <View className="h-20 w-20 items-center justify-center rounded-lg bg-gray-100">
                      <MaterialIcons name="image-not-supported" size={24} color="#9ca3af" />
                    </View>
                  )}
                  <View>
                    <Text className="text-center text-lg">{item.ItemName}</Text>

                    <Text className="text-center text-sm">{`Stocks: ${item.stock}`}</Text>
                  </View>
                </View>
                <Text className="text-center text-lg font-semibold">{`P ${item.price}`}</Text>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
};

export default ItemRow;
