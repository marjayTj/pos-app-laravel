import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, Text, View } from 'react-native';

export type CategoryListItem = {
  id: number;
  name: string;
};

type Props = {
  categories: CategoryListItem[];
  onAdd?: () => void;
  onDelete?: (category: CategoryListItem) => void;
  onSelect?: (category: CategoryListItem) => void;
};

const CategoryListScreen = ({ categories, onAdd, onDelete, onSelect }: Props) => {
  return (
    <View className="flex-1 bg-custom-gray-input pb-10">
      <View className="mt-1">
        {categories.map((category) => (
          <View
            key={category.id}
            className="flex-row items-center justify-between border-b border-gray-200 bg-white px-4 py-5"
          >
            <Pressable
              onPress={() => onSelect?.(category)}
              className="flex-1 flex-row items-center"
            >
              <View className="mr-3 h-5 w-5 rounded-full bg-custom-green" />
              <Text className="text-2xl text-gray-800">{category.name}</Text>
            </Pressable>
            <Pressable onPress={() => onDelete?.(category)}>
              <MaterialIcons name="delete" size={28} color="#ff3b30" />
            </Pressable>
          </View>
        ))}
      </View>

      <Pressable
        onPress={onAdd}
        className="absolute bottom-8 right-6 h-14 w-14 items-center justify-center rounded-full bg-custom-green"
      >
        <MaterialIcons name="add" size={34} color="white" />
      </Pressable>
    </View>
  );
};

export default CategoryListScreen;
