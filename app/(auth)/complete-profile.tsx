import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCustomAlert } from '@/context/CustomAlertContext';
import { useAuth } from '@/context/AuthContext';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { AnimatedButton } from '@/components/AnimatedButton';
import { SkillCategory } from '@/types/database.types';

export default function CompleteProfileScreen() {
  const { colors, spacing, radii, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showAlert } = useCustomAlert();
  const { session } = useAuth();
  
  const [loading, setLoading] = useState(false);
  const [fetchingConfig, setFetchingConfig] = useState(true);
  const [categories, setCategories] = useState<SkillCategory[]>([]);
  
  const [bio, setBio] = useState('');
  const [contact, setContact] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  useEffect(() => {
    const fetchCategories = async () => {
      const { data } = await supabase.from('skill_categories').select('*').order('name');
      if (data) setCategories(data);
      setFetchingConfig(false);
    };
    fetchCategories();
  }, []);

  const handleComplete = async () => {
    if (!bio.trim() || !contact.trim() || !selectedCategory) {
      showAlert('Error', 'Please fill out all fields.');
      return;
    }

    if (!session?.user.id) {
      showAlert('Error', 'No authenticated session found.');
      return;
    }

    setLoading(true);
    const { error } = await supabase
      .from('profiles')
      .update({
        bio: bio.trim(),
        contact_number: contact.trim(),
        skill_category_id: selectedCategory,
      })
      .eq('user_id', session.user.id);
      
    setLoading(false);

    if (error) {
      showAlert('Error', 'Failed to update profile: ' + error.message);
    } else {
      router.replace('/(user)');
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
        <Text style={[typography.h2, { color: colors.text, marginBottom: spacing.sm }]}>Almost Done!</Text>
        <Text style={[typography.body, { color: colors.textSecondary, marginBottom: spacing.xl }]}>
          Please complete your profile to continue.
        </Text>

        <View style={styles.inputGroup}>
          <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Bio</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.surfaceElevated, color: colors.text, borderColor: colors.border, borderRadius: radii.md, height: 80 }]}
            placeholder="Tell us about yourself..."
            placeholderTextColor={colors.textSecondary}
            value={bio}
            onChangeText={setBio}
            multiline
            textAlignVertical="top"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Contact Number</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.surfaceElevated, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
            placeholder="0300-1234567"
            placeholderTextColor={colors.textSecondary}
            value={contact}
            onChangeText={setContact}
            keyboardType="phone-pad"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Primary Skill</Text>
          {fetchingConfig ? (
             <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => setSelectedCategory(cat.id)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: radii.full,
                    backgroundColor: selectedCategory === cat.id ? colors.primary : colors.surfaceElevated,
                    borderWidth: 1,
                    borderColor: selectedCategory === cat.id ? colors.primary : colors.border,
                  }}
                >
                  <Text style={[typography.caption, { color: selectedCategory === cat.id ? '#fff' : colors.text }]}>
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <AnimatedButton 
          style={[styles.button, { backgroundColor: colors.primary, borderRadius: radii.md, marginTop: spacing.md }]}
          onPress={handleComplete}
          disabled={loading || fetchingConfig}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={[typography.body, { color: '#fff', fontWeight: '600' }]}>Complete Profile</Text>
          )}
        </AnimatedButton>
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
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  inputGroup: {
    marginBottom: 20,
  },
  input: {
    borderWidth: 1,
    padding: 16,
    fontSize: 16,
  },
  button: {
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
