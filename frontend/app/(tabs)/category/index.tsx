import CategoryListScreen from '@/components/category/CategoryListScreen';
import type { CategoryListItem } from '@/components/category/CategoryListScreen';
import { CategoriesRepo, StoresRepo, getDb } from '@/db';
import { useFocusEffect } from '@react-navigation/native';
import HeaderName from '@/components/header/HeaderName';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

const CategoryScreen = () => {
  const router = useRouter();
  const [categories, setCategories] = useState<CategoryListItem[]>([]);

  const loadCategories = useCallback(async () => {
    const db = await getDb();
    const storeId = await StoresRepo.getDefaultId(db);
    const rows = await CategoriesRepo.listByStore(db, storeId);
    setCategories(rows);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCategories().catch(console.error);
    }, [loadCategories]),
  );

  const handleDelete = async (category: CategoryListItem) => {
    const db = await getDb();
    const storeId = await StoresRepo.getDefaultId(db);
    await CategoriesRepo.remove(db, category.id, storeId);
    await loadCategories();
  };

  const handleSelect = (category: CategoryListItem) => {
    router.push({
      pathname: '/(tabs)/category/addCategory',
      params: { categoryId: String(category.id), name: category.name },
    });
  };

  return (
    <SafeAreaView className="flex-1">
      <HeaderName title="Category" onBack={() => router.push('/(tabs)/items')} />
      <CategoryListScreen
        categories={categories}
        onAdd={() => router.push('/(tabs)/category/addCategory')}
        onDelete={handleDelete}
        onSelect={handleSelect}
      />
    </SafeAreaView>
  );
};

export default CategoryScreen;
