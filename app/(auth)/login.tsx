import React, { useState } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, Platform } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { useRouter, Link } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCustomAlert } from '@/context/CustomAlertContext';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { AnimatedButton } from '@/components/AnimatedButton';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const { colors, spacing, radii, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showAlert } = useCustomAlert();
  
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = async () => {
    if (!email || !password) {
      showAlert('Error', 'Please enter both email and password.');
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);

    if (error) {
      showAlert('Login Failed', error.message);
    }
    // On success, AuthContext will automatically redirect to the correct role layout
  };

  const handleGoogleLogin = async () => {
    try {
      const redirectUrl = Linking.createURL('/(auth)/oauth-callback');
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
        },
      });

      if (error) throw error;

      if (data?.url) {
        const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);
        if (result.type === 'success' && result.url) {
          router.replace(`/(auth)/oauth-callback?url=${encodeURIComponent(result.url)}`);
        }
      }
    } catch (err: any) {
      showAlert('Error', err.message);
    }
  };

  return (
    <Animated.View 
      entering={SlideInRight}
      exiting={SlideOutRight}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <KeyboardAwareScrollView 
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: spacing.lg, paddingTop: insets.top, paddingBottom: insets.bottom }}
        keyboardShouldPersistTaps="handled"
        enableOnAndroid={true}
        extraScrollHeight={20}
      >
      <View style={[styles.card, { backgroundColor: colors.surface, borderRadius: radii.lg, borderColor: colors.border, shadowColor: colors.shadow }]}>
        <Text style={[typography.h2, { color: colors.text, marginBottom: spacing.sm }]}>Welcome Back</Text>
        <Text style={[typography.body, { color: colors.textSecondary, marginBottom: spacing.xl }]}>
          Log in to continue collaborating.
        </Text>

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

        <View style={styles.inputGroup}>
          <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Password</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.surfaceElevated, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
            placeholder="••••••••"
            placeholderTextColor={colors.textSecondary}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
        </View>

        <Link href={"/(auth)/forgot-password" as any} asChild>
          <TouchableOpacity style={{ alignSelf: 'flex-end', marginBottom: spacing.lg }}>
            <Text style={{ color: colors.primary, fontWeight: '500' }}>Forgot password?</Text>
          </TouchableOpacity>
        </Link>

        <AnimatedButton 
          style={[styles.button, { backgroundColor: colors.primary, borderRadius: radii.md }]}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={[typography.body, { color: '#fff', fontWeight: '600' }]}>Sign In</Text>
          )}
        </AnimatedButton>

        <View style={styles.dividerContainer}>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Text style={{ color: colors.textSecondary, marginHorizontal: spacing.sm }}>OR</Text>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
        </View>

        <AnimatedButton 
          style={[styles.buttonOutline, { borderColor: colors.primary, borderRadius: radii.md, marginBottom: spacing.md }]}
          onPress={() => router.push('/(auth)/magic-link' as any)}
        >
          <Text style={[typography.body, { color: colors.primary, fontWeight: '600' }]}>Use magic link instead</Text>
        </AnimatedButton>

        <AnimatedButton 
          style={[styles.buttonOutline, { borderColor: colors.text, borderRadius: radii.md }]}
          onPress={handleGoogleLogin}
        >
          <Text style={[typography.body, { color: colors.text, fontWeight: '600' }]}>Continue with Google</Text>
        </AnimatedButton>
        
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl }}>
          <Text style={{ color: colors.textSecondary }}>New to Kollab? </Text>
          <Link href={"/(auth)/signup" as any} asChild>
            <TouchableOpacity>
              <Text style={{ color: colors.primary, fontWeight: '600' }}>Sign Up</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </View>
      </KeyboardAwareScrollView>
    </Animated.View>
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
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 24,
  },
  divider: {
    flex: 1,
    height: 1,
  }
});
