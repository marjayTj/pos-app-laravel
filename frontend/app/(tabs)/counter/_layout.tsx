import { Stack } from 'expo-router';
import { CounterOrderProvider } from '@/components/counter/CounterOrderContext';

export default function CounterLayout() {
  return (
    <CounterOrderProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="discount" options={{ presentation: 'modal' }} />
      </Stack>
    </CounterOrderProvider>
  );
}
