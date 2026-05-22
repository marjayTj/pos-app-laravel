import { pos } from '@/constants/icons';
import { DEFAULT_ADMIN_PASSWORD, DEFAULT_ADMIN_USERNAME } from '@/db';
import { useAuth } from '@/context/auth';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, Text, TextInput, View } from 'react-native';

const SignIn = () => {
  const router = useRouter();
  const { signIn } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const handleSignIn = () => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    setErrorText(null);

    (async () => {
      const result = await signIn(username, password);
      if (!result.ok) {
        setErrorText(result.error);
        return;
      }
      router.replace('/(tabs)/reports');
    })()
      .catch((error) => {
        console.error(error);
        setErrorText('Failed to sign in. Please try again.');
      })
      .finally(() => setIsSigningIn(false));
  };

  return (
    <View className="flex-1 justify-center bg-custom-gray-input px-6">
      <View className="rounded-2xl border border-gray-200 bg-white p-5">
        <View className="mb-4 items-center">
          <Image source={pos} className="h-16 w-14 rounded-md" resizeMode="contain" />
          <Text className="mt-3 text-center font-poppins-semibold text-2xl text-gray-900">
            Sign In
          </Text>
        </View>

        <Text className="mb-1 text-[11px] font-semibold uppercase text-gray-500">Username</Text>
        <TextInput
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900"
          placeholder="Enter username"
          placeholderTextColor="#94a3b8"
        />

        <Text className="mb-1 mt-3 text-[11px] font-semibold uppercase text-gray-500">
          Password
        </Text>
        <View className="relative">
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!isPasswordVisible}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 pr-10 text-sm text-gray-900"
            placeholder="Enter password"
            placeholderTextColor="#94a3b8"
          />
          <Pressable
            onPress={() => setIsPasswordVisible((prev) => !prev)}
            className="absolute bottom-0 right-0 top-0 w-10 items-center justify-center"
          >
            <MaterialIcons
              name={isPasswordVisible ? 'visibility-off' : 'visibility'}
              size={18}
              color="#64748b"
            />
          </Pressable>
        </View>

        {errorText ? (
          <View className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2">
            <Text className="text-[11px] text-red-700">{errorText}</Text>
          </View>
        ) : null}

        <Pressable
          onPress={handleSignIn}
          disabled={isSigningIn}
          className={`mt-4 rounded-lg py-2.5 ${isSigningIn ? 'bg-gray-300' : 'bg-custom-green'}`}
        >
          {isSigningIn ? (
            <View className="flex-row items-center justify-center gap-2">
              <ActivityIndicator size="small" color="#fff" />
              <Text className="text-xs font-semibold text-white">Signing In...</Text>
            </View>
          ) : (
            <Text className="text-center text-xs font-semibold text-white">Sign In</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
};

export default SignIn;
