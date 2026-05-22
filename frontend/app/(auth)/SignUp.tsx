import { View, Text, Image, TextInput, TouchableOpacity, Pressable } from 'react-native';
import { pos } from '@/constants/icons';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';

const SignUp = () => {
  return (
    <View className="px-6 py-8 font-poppins-bold">
      <View className="mb-10 flex-row items-center justify-between">
        <Pressable>
          <FontAwesome5 name="arrow-left" size={24} color="black" />
        </Pressable>

        <Image source={pos} className="h-14 w-12" resizeMode="contain" />
      </View>

      <Text className="mb-6 text-center font-poppins-semibold text-4xl">Create Account</Text>

      <View className="mb-4 space-y-4">
        <Text className="mb-2 font-poppins font-semibold text-gray-700">Name</Text>
        <TextInput
          className="bg-custom-gray h-12 rounded-xl px-4 py-2 font-poppins"
          placeholder="Juan Delacruz"
        />
      </View>
      <View className="mb-4 space-y-4">
        <Text className="text- mb-2 font-poppins text-gray-700">Username</Text>
        <TextInput
          className="bg-custom-gray h-12 rounded-xl px-4 font-poppins"
          placeholder="Input Username"
        />
      </View>
      <View className="mb-4 space-y-4">
        <Text className="mb-2 font-poppins text-gray-700">Password</Text>
        <TextInput
          className="bg-custom-gray h-12 rounded-xl px-4 font-poppins"
          placeholder="Input Password"
        />
      </View>
      <View className="mb-4 space-y-4">
        <Text className="mb-2 font-poppins text-gray-700">Username</Text>
        <TextInput
          className="bg-custom-gray h-12 rounded-xl px-4 font-poppins"
          placeholder="Confirm Password"
        />
      </View>

      <TouchableOpacity className="mt-4 flex items-center justify-center rounded-2xl bg-custom-green py-4">
        <Text className="font-sans font-bold text-white">SAVE ACCOUNT</Text>
      </TouchableOpacity>
    </View>
  );
};

export default SignUp;
