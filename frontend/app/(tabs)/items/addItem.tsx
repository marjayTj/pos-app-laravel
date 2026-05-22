import HeaderName from '@/components/header/HeaderName';
import AddItemForm, { type AddItemFormRecord } from '@/components/items/AddItem';
import { ItemsRepo, StoresRepo, getDb } from '@/db';
import { useFocusEffect } from '@react-navigation/native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const AddItemScreen = () => {
  const router = useRouter();
  const { itemId, id } = useLocalSearchParams<{
    itemId?: string | string[];
    id?: string | string[];
  }>();
  const itemIdParam = itemId ?? id;
  const editItemIdRaw = Array.isArray(itemIdParam) ? (itemIdParam[0] ?? '') : (itemIdParam ?? '');
  const editItemId = Number.parseInt(editItemIdRaw, 10);
  const isUpdateMode = Number.isFinite(editItemId) && editItemId > 0;
  const [initialItem, setInitialItem] = useState<AddItemFormRecord | null>(null);
  const [isLoading, setIsLoading] = useState(isUpdateMode);

  useFocusEffect(
    useCallback(() => {
      if (!isUpdateMode) {
        setInitialItem(null);
        setIsLoading(false);
        return;
      }

      let cancelled = false;
      setIsLoading(true);
      (async () => {
        const db = await getDb();
        const storeId = await StoresRepo.getDefaultId(db);

        let row: {
          id: number;
          category_id: number;
          category_name: string;
          name: string;
          barcode: string | null;
          image_uri: string | null;
          sell_by: 'unit' | 'fraction';
          fraction_unit: string | null;
          selling_price: number;
          cost_price: number;
          stock_qty: number;
          min_stock: number | null;
          max_stock: number | null;
          expiration_date: string | null;
        } | null = null;

        try {
          row = await ItemsRepo.getWithCategory(db, editItemId, storeId);
        } catch (error) {
          console.error(error);
        }

        // Fallback to listByStore lookup when direct detail query fails.
        if (!row) {
          const rows = (await ItemsRepo.listByStore(db, storeId)) as {
            id: number;
            category_id: number;
            category_name: string;
            name: string;
            barcode?: string | null;
            image_uri?: string | null;
            sell_by?: 'unit' | 'fraction';
            fraction_unit?: string | null;
            selling_price: number;
            cost_price: number;
            stock_qty: number;
            min_stock?: number | null;
            max_stock?: number | null;
            expiration_date?: string | null;
          }[];
          const fallbackRow = rows.find((item) => Number(item.id) === editItemId);
          if (fallbackRow) {
            row = {
              id: Number(fallbackRow.id),
              category_id: Number(fallbackRow.category_id),
              category_name: String(fallbackRow.category_name ?? ''),
              name: String(fallbackRow.name ?? ''),
              barcode: fallbackRow.barcode ?? null,
              image_uri: fallbackRow.image_uri ?? null,
              sell_by: fallbackRow.sell_by === 'fraction' ? 'fraction' : 'unit',
              fraction_unit: fallbackRow.fraction_unit ?? null,
              selling_price: Number(fallbackRow.selling_price ?? 0),
              cost_price: Number(fallbackRow.cost_price ?? 0),
              stock_qty: Number(fallbackRow.stock_qty ?? 0),
              min_stock:
                fallbackRow.min_stock == null ? null : Number(fallbackRow.min_stock ?? null),
              max_stock:
                fallbackRow.max_stock == null ? null : Number(fallbackRow.max_stock ?? null),
              expiration_date: fallbackRow.expiration_date ?? null,
            };
          }
        }
        if (cancelled) return;

        if (!row) {
          setInitialItem(null);
          setIsLoading(false);
          return;
        }

        setInitialItem({
          id: Number(row.id),
          categoryId: Number(row.category_id),
          ItemName: String(row.name),
          barcode: String(row.barcode ?? ''),
          category: String(row.category_name),
          imageUri: String(row.image_uri ?? ''),
          price: Number(row.selling_price ?? 0),
          costPrice: Number(row.cost_price ?? 0),
          stock: Number(row.stock_qty ?? 0),
          minStock: row.min_stock == null ? null : Number(row.min_stock),
          maxStock: row.max_stock == null ? null : Number(row.max_stock),
          expirationDate: String(row.expiration_date ?? ''),
          sellBy: row.sell_by,
          fractionUnit: row.fraction_unit ?? '',
        });
        setIsLoading(false);
      })().catch((error) => {
        console.error(error);
        if (!cancelled) {
          setIsLoading(false);
        }
      });

      return () => {
        cancelled = true;
      };
    }, [editItemId, isUpdateMode]),
  );

  return (
    <SafeAreaView className="flex-1">
      <HeaderName
        title={isUpdateMode ? 'Update Item' : 'Add Item'}
        onBack={() => router.push('/(tabs)/items')}
      />
      {isLoading ? (
        <Text className="p-4 text-sm text-gray-500">Loading item...</Text>
      ) : (
        <AddItemForm initialItem={initialItem} />
      )}
    </SafeAreaView>
  );
};
export default AddItemScreen;
