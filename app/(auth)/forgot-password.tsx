import React, { useState } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { useCustomAlert } from '@/context/CustomAlertContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { AnimatedButton } from '@/components/AnimatedButton';

export default function ForgotPasswordScreen() {
  const { colors, spacing, radii, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showAlert } = useCustomAlert();
  
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  const handleReset = async () => {
    if (!email) {
      showAlert('Error', 'Please enter your email.');
      return;
    }

    setLoading(true);
    // Point the reset link deep link to our new update-password screen
    const redirectUrl = Linking.createURL('/(auth)/update-password');
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectUrl,
    });
    setLoading(false);

    if (error) {
      showAlert('Error', error.message);
    } else {
      setSent(true);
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
        <Text style={[typography.h2, { color: colors.text, marginBottom: spacing.sm }]}>Reset Password</Text>
        <Text style={[typography.body, { color: colors.textSecondary, marginBottom: spacing.xl }]}>
          {sent 
            ? "If an account exists, we've sent a password reset link to your email." 
            : "Enter your email address and we'll send you a link to reset your password."}
        </Text>

        {!sent ? (
          <>
            <View style={styles.inputGroup}>
              <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Email</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.surfaceElevated, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
                placeholder="student@skt.umt.edu.pk"
                placeholderTextColor={colors.textSecondary}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>

            <AnimatedButton 
              style={[styles.button, { backgroundColor: colors.primary, borderRadius: radii.md, marginTop: spacing.md }]}
              onPress={handleReset}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={[typography.body, { color: '#fff', fontWeight: '600' }]}>Send Reset Link</Text>
              )}
            </AnimatedButton>
          </>
        ) : (
          <TouchableOpacity 
            style={[styles.buttonOutline, { borderColor: colors.primary, borderRadius: radii.md, marginTop: spacing.md }]}
            onPress={() => router.back()}
          >
            <Text style={[typography.body, { color: colors.primary, fontWeight: '600' }]}>Back to Login</Text>
          </TouchableOpacity>
        )}

        {!sent && (
          <TouchableOpacity 
            style={{ alignSelf: 'center', marginTop: spacing.xl }}
            onPress={() => router.back()}
          >
            <Text style={{ color: colors.textSecondary, fontWeight: '500' }}>Cancel</Text>
          </TouchableOpacity>
        )}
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
  },
  buttonOutline: {
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  }
});
