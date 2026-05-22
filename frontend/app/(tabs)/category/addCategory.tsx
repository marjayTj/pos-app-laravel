import AddCategoryForm from '@/components/category/AddCategoryForm';
import HeaderName from '@/components/header/HeaderName';
import { CategoriesRepo, StoresRepo, getDb } from '@/db';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const AddCategoryScreen = () => {
  const router = useRouter();
  const { categoryId, name } = useLocalSearchParams<{
    categoryId?: string | string[];
    name?: string | string[];
  }>();
  const currentName = Array.isArray(name) ? (name[0] ?? '') : (name ?? '');
  const editCategoryIdRaw = Array.isArray(categoryId) ? (categoryId[0] ?? '') : (categoryId ?? '');
  const editCategoryId = Number.parseInt(editCategoryIdRaw, 10);
  const isUpdateMode = Number.isFinite(editCategoryId) && editCategoryId > 0;

  return (
    <SafeAreaView className="flex-1">
      <HeaderName
        title={isUpdateMode ? 'Update Category' : 'Add Category'}
        onBack={() => router.back()}
      />
      <AddCategoryForm
        initialName={currentName}
        submitLabel={isUpdateMode ? 'Update' : 'Save'}
        onSave={(name) => {
          return (async () => {
            const db = await getDb();
            const storeId = await StoresRepo.getDefaultId(db);
            if (isUpdateMode) {
              await CategoriesRepo.update(db, editCategoryId, { name }, storeId);
            } else {
              await CategoriesRepo.insert(db, { store_id: storeId, name });
            }
          })()
            .then(() => {
              Alert.alert(
                'Success',
                isUpdateMode ? 'Category updated successfully.' : 'Category saved successfully.',
              );
              return true;
            })
            .catch((error) => {
              console.error(error);
              Alert.alert('Save failed', 'Unable to save category. Please try again.');
              return false;
            });
        }}
      />
    </SafeAreaView>
  );
};

export default AddCategoryScreen;
