import React, { useState } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCustomAlert } from '@/context/CustomAlertContext';
import { useRouter } from 'expo-router';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { AnimatedButton } from '@/components/AnimatedButton';

export default function UpdatePasswordScreen() {
  const { colors, spacing, radii, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showAlert } = useCustomAlert();
  
  const [loading, setLoading] = useState(false);
  const [password, setPassword] = useState('');

  const handleUpdate = async () => {
    if (!password || password.length < 6) {
      showAlert('Error', 'Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    // When this screen is opened via deep link, Supabase establishes a session.
    // updateUser relies on that active session to update the password securely.
    const { error } = await supabase.auth.updateUser({
      password: password
    });
    setLoading(false);

    if (error) {
      showAlert('Error updating password', error.message);
    } else {
      showAlert('Success', 'Your password has been updated.', [
        { 
          text: 'OK', 
          // If the user updates their password successfully, AuthContext should naturally handle routing
          // But we can proactively push them to root to let the context evaluate it
          onPress: () => router.replace('/' as any) 
        }
      ]);
    }
  };

  return (
    <Animated.ScrollView 
      entering={SlideInRight}
      exiting={SlideOutRight}
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: spacing.lg, paddingTop: insets.top, paddingBottom: insets.bottom }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[styles.card, { backgroundColor: colors.surface, borderRadius: radii.lg, borderColor: colors.border, shadowColor: colors.shadow }]}>
        <Text style={[typography.h2, { color: colors.text, marginBottom: spacing.sm }]}>Set New Password</Text>
        <Text style={[typography.body, { color: colors.textSecondary, marginBottom: spacing.xl }]}>
          Please enter your new password below.
        </Text>

        <View style={styles.inputGroup}>
          <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>New Password</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.surfaceElevated, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
            placeholder="••••••••"
            placeholderTextColor={colors.textSecondary}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
        </View>

        <AnimatedButton 
          style={[styles.button, { backgroundColor: colors.primary, borderRadius: radii.md, marginTop: spacing.md }]}
          onPress={handleUpdate}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={[typography.body, { color: '#fff', fontWeight: '600' }]}>Update Password</Text>
          )}
        </AnimatedButton>
      </View>
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 24,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 5,
  },
  inputGroup: {
    marginBottom: 16,
  },
  input: {
    height: 48,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  button: {
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  }
});
