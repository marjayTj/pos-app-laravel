import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

type Props = {
  initialName?: string;
  submitLabel?: string;
  onSave?: (name: string) => Promise<boolean> | boolean;
};

const AddCategoryForm = ({ initialName = '', submitLabel = 'Save', onSave }: Props) => {
  const [name, setName] = useState(initialName);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setName(initialName);
  }, [initialName]);

  const handleSave = () => {
    if (isSaving) return;
    const value = name.trim();
    if (!value) return;
    setIsSaving(true);
    Promise.resolve(onSave?.(value))
      .then((success) => {
        if (success !== false) {
          setName('');
        }
      })
      .catch(console.error)
      .finally(() => setIsSaving(false));
  };

  return (
    <View className="flex-1 bg-custom-gray-input">
      <View className="border-b border-gray-200 bg-white px-4 py-2">
        <View className="mr-3 flex-row items-start">
          <MaterialIcons
            name="check-circle"
            size={20}
            color="#9ca3af"
            style={{ marginRight: 8, marginTop: 2 }}
          />
          <View className="flex-1">
            <Text className="text-[10px] text-gray-400">Category Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Ex: Apple"
              placeholderTextColor="#9ca3af"
              className="text-2xl text-gray-700"
            />
          </View>
        </View>
      </View>

      <View className="items-center pt-6">
        <Pressable
          onPress={handleSave}
          disabled={!name.trim() || isSaving}
          className={`h-10 w-48 items-center justify-center rounded-full ${
            name.trim() && !isSaving ? 'bg-custom-green' : 'bg-gray-300'
          }`}
        >
          <Text className="font-poppins-medium text-sm text-white">
            {isSaving ? 'Saving...' : submitLabel}
          </Text>
        </Pressable>
      </View>
    </View>
  );
};

export default AddCategoryForm;
