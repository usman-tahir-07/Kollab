import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, Modal, Platform } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { supabase } from '@/services/supabase';
import { ALLOWED_DOMAINS } from '@/constants/allowedDomains';
import { useTheme } from '@/hooks/useTheme';
import { useRouter, Link } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCustomAlert } from '@/context/CustomAlertContext';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { AnimatedButton } from '@/components/AnimatedButton';

export default function SignupScreen() {
  const { colors, spacing, radii, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showAlert } = useCustomAlert();
  
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<{ id: string, name: string }[]>([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [bio, setBio] = useState('');
  const [contactNumber, setContactNumber] = useState('');

  useEffect(() => {
    const fetchCategories = async () => {
      const { data, error } = await supabase.from('skill_categories').select('id, name').order('name');
      if (data) setCategories(data);
    };
    fetchCategories();
  }, []);

  const handleSignup = async () => {
    if (!fullName || !email || !password || !categoryId) {
      showAlert('Error', 'Please fill out all required fields.');
      return;
    }

    const emailDomain = email.split('@')[1];
    if (!ALLOWED_DOMAINS.includes(emailDomain)) {
      showAlert('Invalid Email', `Please use your university email (@${ALLOWED_DOMAINS[0]}).`);
      return;
    }

    setLoading(true);

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          bio: bio,
          skill_category_id: categoryId,
          contact_number: contactNumber,
          role: 'STUDENT',
        }
      }
    });

    setLoading(false);

    if (authError) {
      showAlert('Signup Error', authError.message);
      return;
    }

    if (authData.user) {
      showAlert(
        'Account Created',
        'Please check your email to verify your account before logging in.',
        [{ text: 'OK', onPress: () => router.push('/(auth)/login' as any) }]
      );
    }
  };

  const selectedCategory = categories.find(c => c.id === categoryId);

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
        <Text style={[typography.h2, { color: colors.text, marginBottom: spacing.md }]}>Join Kollab</Text>
        <Text style={[typography.body, { color: colors.textSecondary, marginBottom: spacing.xl }]}>
          Create your student skill profile.
        </Text>

        <View style={styles.inputGroup}>
          <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Full Name *</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.surfaceElevated, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
            placeholder="John Doe"
            placeholderTextColor={colors.textSecondary}
            value={fullName}
            onChangeText={setFullName}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>University Email *</Text>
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

        <View style={styles.inputGroup}>
          <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Password *</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.surfaceElevated, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
            placeholder="••••••••"
            placeholderTextColor={colors.textSecondary}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Main Skill Category *</Text>
          <TouchableOpacity 
            style={[styles.input, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderRadius: radii.md, justifyContent: 'center' }]}
            onPress={() => setShowCategoryModal(true)}
          >
            <Text style={{ color: selectedCategory ? colors.text : colors.textSecondary }}>
              {selectedCategory ? selectedCategory.name : 'Select a category...'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.inputGroup}>
          <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Bio</Text>
          <TextInput
            style={[[styles.input, { height: 80 }], { backgroundColor: colors.surfaceElevated, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
            placeholder="Tell us about your skills..."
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
            placeholder="0300 1234567"
            placeholderTextColor={colors.textSecondary}
            value={contactNumber}
            onChangeText={setContactNumber}
            keyboardType="phone-pad"
          />
        </View>

        <AnimatedButton 
          style={[styles.button, { backgroundColor: colors.primary, borderRadius: radii.md, marginTop: spacing.md }]}
          onPress={handleSignup}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={[typography.body, { color: '#fff', fontWeight: '600' }]}>Sign Up</Text>
          )}
        </AnimatedButton>
        
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl }}>
          <Text style={{ color: colors.textSecondary }}>Already have an account? </Text>
          <Link href={"/(auth)/login" as any} asChild>
            <TouchableOpacity>
              <Text style={{ color: colors.primary, fontWeight: '600' }}>Log In</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </View>

      {/* Category Picker Modal */}
      <Modal visible={showCategoryModal} animationType="slide" transparent={true}>
        <View style={[styles.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
          <View style={[styles.modalContent, { backgroundColor: colors.surfaceElevated, borderRadius: radii.lg, padding: spacing.lg }]}>
            <Text style={[typography.h3, { color: colors.text, marginBottom: spacing.md }]}>Select Category</Text>
            <ScrollView>
              {categories.map((cat) => (
                <TouchableOpacity 
                  key={cat.id} 
                  style={[styles.modalItem, { borderBottomColor: colors.border }]}
                  onPress={() => {
                    setCategoryId(cat.id);
                    setShowCategoryModal(false);
                  }}
                >
                  <Text style={[typography.body, { color: colors.text }]}>{cat.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity 
              style={[styles.modalCloseButton, { backgroundColor: colors.primarySoft, borderRadius: radii.md }]}
              onPress={() => setShowCategoryModal(false)}
            >
              <Text style={{ color: colors.primary, fontWeight: '600', textAlign: 'center' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalContent: {
    maxHeight: '70%',
    paddingBottom: 40,
  },
  modalItem: {
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalCloseButton: {
    padding: 16,
    marginTop: 16,
  }
});
