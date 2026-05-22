import AppHeader from '@/components/header/AppHeader';
import NavbarBottom from '@/components/header/NavbarBottom';
import ItemActionsFab from '@/components/items/ItemActionsFab';
import ItemRow from '@/components/items/ItemRow';
import { profile } from '@/constants/icons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import { View, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const Items = () => {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1">
      <View className="flex-1 bg-custom-gray-input">
        <AppHeader
          leftSlot={<MaterialIcons name="menu" size={24} color="white" />}
          rightSlot={
            <Image source={profile} className="h-12 w-12 rounded-full" resizeMode="contain" />
          }
        />

        <ItemRow />
        <ItemActionsFab onAddCategory={() => router.push('../category')} />
        <NavbarBottom />
      </View>
    </SafeAreaView>
  );
};

export default Items;
