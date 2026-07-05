import { Redirect, Stack, usePathname } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { View, ActivityIndicator } from 'react-native';

export default function AuthLayout() {
  const { session, profile, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const pathname = usePathname();

  // Allow update-password and complete-profile screens through without redirect
  const isUpdatePassword = pathname.includes('update-password');
  const isCompleteProfile = pathname.includes('complete-profile');

  if (session && !isUpdatePassword) {
    // Check for incomplete profile — only for existing sessions
    const profileIncomplete = !profile || !profile.bio || !profile.contact_number || !profile.skill_category_id;

    if (profileIncomplete) {
      // If we're already on the complete-profile screen, just render it
      if (isCompleteProfile) {
        return <Stack screenOptions={{ headerShown: false, animation: 'none' }} />;
      }
      return <Redirect href={"/(auth)/complete-profile" as any} />;
    }

    // Profile is complete — redirect to the correct area
    if (profile.role === 'ADMIN') {
      return <Redirect href={"/(admin)" as any} />;
    } else {
      return <Redirect href={"/(user)" as any} />;
    }
  }

  return <Stack screenOptions={{ headerShown: false, animation: 'none' }} />;
}
