import { useAuth } from '@/context/auth';
import { Redirect } from 'expo-router';

export default function RootIndex() {
  const { user } = useAuth();
  if (!user) return <Redirect href="/(auth)/SignIn" />;
  return <Redirect href="/(tabs)/reports" />;
}
