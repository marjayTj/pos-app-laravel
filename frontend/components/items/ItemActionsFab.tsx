import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = {
  onAddItem?: () => void;
  onAddCategory?: () => void;
  onAddIngredient?: () => void;
};

type ActionButtonProps = {
  label: string;
  onPress: () => void;
  primary?: boolean;
};

const ActionButton = ({ label, onPress, primary = false }: ActionButtonProps) => {
  return (
    <Pressable
      onPress={onPress}
      className={`h-12 w-full items-center justify-center rounded-full border ${
        primary ? 'border-custom-green bg-custom-green' : 'border-black bg-white'
      }`}
    >
      <Text className={`font-poppins-medium text-xl ${primary ? 'text-white' : 'text-black'}`}>
        {label}
      </Text>
    </Pressable>
  );
};

const ItemActionsFab = ({ onAddItem, onAddCategory, onAddIngredient }: Props) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [isOpen, setIsOpen] = useState(false);

  const handlePress = (callback?: () => void) => {
    setIsOpen(false);
    callback?.();
  };

  return (
    <>
      <Pressable
        onPress={() => setIsOpen(true)}
        className="absolute right-6 z-40 h-14 w-14 items-center justify-center rounded-full bg-custom-green shadow"
        style={{ bottom: insets.bottom + 72 }}
      >
        <MaterialIcons name="add" size={34} color="white" />
      </Pressable>

      <Modal
        transparent
        animationType="fade"
        visible={isOpen}
        onRequestClose={() => setIsOpen(false)}
      >
        <View className="flex-1 justify-end bg-black/20">
          <Pressable className="absolute inset-0" onPress={() => setIsOpen(false)} />

          <View
            className="w-full items-center border-t border-gray-200 bg-white px-6 pt-6"
            style={{ paddingBottom: insets.bottom + 16 }}
          >
            <View className="w-full max-w-xs gap-3">
              <ActionButton
                label="Add Item"
                primary
                onPress={() => handlePress(() => router.push('/(tabs)/items/addItem'))}
              />
              <ActionButton
                label="Add Category"
                onPress={() => handlePress(onAddCategory ?? (() => router.push('../category')))}
              />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

export default ItemActionsFab;
