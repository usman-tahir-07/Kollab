import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { View, ActivityIndicator } from 'react-native';

export default function UserLayout() {
  const { session, profile, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!session) {
    return <Redirect href={"/(auth)" as any} />;
  }

  if (profile?.role === 'ADMIN') {
    return <Redirect href={"/(admin)" as any} />;
  }

  return <Stack screenOptions={{ headerShown: false, animation: 'none' }} />;
}
