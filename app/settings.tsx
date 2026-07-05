import React, { useContext } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Switch, Alert, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeContext, ThemeMode } from '@/context/ThemeContext';
import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { useCustomAlert } from '@/context/CustomAlertContext';

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, typography, spacing, radii } = useTheme();
  const { showAlert } = useCustomAlert();
  
  // Directly access ThemeContext to set mode
  const themeContext = useContext(ThemeContext);

  const handleSignOut = async () => {
    showAlert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Sign Out', 
        style: 'destructive',
        onPress: async () => {
          await supabase.auth.signOut();
          router.replace('/(auth)/login');
        }
      }
    ]);
  };

  const currentMode = themeContext?.mode || 'system';

  const modes: { label: string; value: ThemeMode; icon: keyof typeof Ionicons.glyphMap }[] = [
    { label: 'Light', value: 'light', icon: 'sunny' },
    { label: 'Dark', value: 'dark', icon: 'moon' },
    { label: 'System', value: 'system', icon: 'settings' },
  ];

  return (
    <Animated.View entering={SlideInRight} exiting={SlideOutRight} style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={{ 
        paddingTop: insets.top, 
        paddingHorizontal: spacing.md, 
        paddingBottom: spacing.sm, 
        flexDirection: 'row', 
        alignItems: 'center', 
        backgroundColor: colors.surfaceElevated,
        borderBottomWidth: 1,
        borderBottomColor: colors.border
      }}>
        <TouchableOpacity onPress={() => router.back()} style={{ padding: spacing.sm, marginLeft: -spacing.sm }}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[typography.h3, { color: colors.text, marginLeft: spacing.sm }]}>Settings</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: insets.bottom + spacing.xxl }}>
        
        <Text style={[typography.h3, { color: colors.text, marginBottom: spacing.md }]}>Appearance</Text>
        
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }]}>
          {modes.map((m, index) => {
            const isSelected = currentMode === m.value;
            return (
              <TouchableOpacity
                key={m.value}
                style={[
                  styles.themeRow, 
                  { borderBottomWidth: index === modes.length - 1 ? 0 : 1, borderBottomColor: colors.border }
                ]}
                onPress={() => themeContext?.setMode(m.value)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name={m.icon} size={20} color={isSelected ? colors.primary : colors.textSecondary} />
                  <Text style={[typography.body, { color: colors.text, marginLeft: spacing.md }]}>
                    {m.label}
                  </Text>
                </View>
                {isSelected && (
                  <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[typography.h3, { color: colors.text, marginTop: spacing.xl, marginBottom: spacing.md }]}>Account</Text>

        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }]}>
          <TouchableOpacity
            style={styles.actionRow}
            onPress={handleSignOut}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="log-out-outline" size={20} color={colors.error} />
              <Text style={[typography.body, { color: colors.error, marginLeft: spacing.md, fontWeight: '600' }]}>
                Sign Out
              </Text>
            </View>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  section: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  themeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  }
});
