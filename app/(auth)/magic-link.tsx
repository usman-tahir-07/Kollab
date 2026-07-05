import React, { useState } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { supabase } from '@/services/supabase';
import { ALLOWED_DOMAINS } from '@/constants/allowedDomains';
import { useTheme } from '@/hooks/useTheme';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import { useCustomAlert } from '@/context/CustomAlertContext';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { AnimatedButton } from '@/components/AnimatedButton';

export default function MagicLinkScreen() {
  const { colors, spacing, radii, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showAlert } = useCustomAlert();
  
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  const handleSendMagicLink = async () => {
    if (!email) {
      showAlert('Error', 'Please enter your email.');
      return;
    }

    const emailDomain = email.split('@')[1];
    if (!ALLOWED_DOMAINS.includes(emailDomain)) {
      showAlert('Invalid Email', `Please use your university email (@${ALLOWED_DOMAINS[0]}).`);
      return;
    }

    setLoading(true);
    
    // We pass a redirect to ensure the app reopens when the link is clicked
    const redirectUrl = Linking.createURL('/');
    const { error } = await supabase.auth.signInWithOtp({ 
      email,
      options: { emailRedirectTo: redirectUrl }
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
        <Text style={[typography.h2, { color: colors.text, marginBottom: spacing.sm }]}>Magic Link</Text>
        <Text style={[typography.body, { color: colors.textSecondary, marginBottom: spacing.xl }]}>
          {sent 
            ? "We've sent a magic link to your email. Click it to log in instantly." 
            : "Enter your university email and we'll send you a password-free login link."}
        </Text>

        {!sent ? (
          <>
            <View style={styles.inputGroup}>
              <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>University Email</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.surfaceElevated, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
                placeholder={`student@${ALLOWED_DOMAINS[0]}`}
                placeholderTextColor={colors.textSecondary}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>

            <AnimatedButton 
              style={[styles.button, { backgroundColor: colors.primary, borderRadius: radii.md, marginTop: spacing.md }]}
              onPress={handleSendMagicLink}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={[typography.body, { color: '#fff', fontWeight: '600' }]}>Send Magic Link</Text>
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
