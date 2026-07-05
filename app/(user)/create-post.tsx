import React, { useState, useEffect } from 'react';
import { 
  View, Text, TextInput, StyleSheet, ScrollView, TouchableOpacity, 
  ActivityIndicator, Alert, Modal, Platform, KeyboardAvoidingView 
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';

import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { SkillCategory } from '@/types/database.types';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { AnimatedButton } from '@/components/AnimatedButton';
import { useAuth } from '@/context/AuthContext';
import { useCustomAlert } from '@/context/CustomAlertContext';

export default function CreatePostScreen() {
  const { colors, typography, spacing, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile } = useAuth();
  const { showAlert } = useCustomAlert();

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [teamSize, setTeamSize] = useState('');
  const [locationName, setLocationName] = useState('');
  
  // Skills State
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  
  // Date State
  const [deadline, setDeadline] = useState<Date>(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)); // Default +1 week
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Data & UI State
  const [categories, setCategories] = useState<SkillCategory[]>([]);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetchingCategories, setFetchingCategories] = useState(true);

  useEffect(() => {
    const fetchCategories = async () => {
      const { data, error } = await supabase.from('skill_categories').select('*').order('name');
      if (data) setCategories(data);
      setFetchingCategories(false);
    };
    fetchCategories();
  }, []);

  const handleAddSkill = () => {
    const trimmed = skillInput.trim();
    if (trimmed && !skills.includes(trimmed)) {
      setSkills([...skills, trimmed]);
      setSkillInput('');
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills(skills.filter(s => s !== skillToRemove));
  };

  const handleDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      setDeadline(selectedDate);
    }
  };

  const handleSubmit = async () => {
    if (!title.trim() || !description.trim() || !categoryId || !teamSize.trim()) {
      showAlert('Required Fields', 'Please fill out the title, description, category, and team size.');
      return;
    }

    const teamSizeNum = parseInt(teamSize, 10);
    if (isNaN(teamSizeNum) || teamSizeNum < 1) {
      showAlert('Invalid Team Size', 'Team size must be a valid number greater than 0.');
      return;
    }

    if (skills.length === 0) {
      showAlert('Required Skills', 'Please add at least one required skill.');
      return;
    }

    setLoading(true);

    try {
      if (!profile?.id) throw new Error('User profile not found. Please try logging in again.');

      const { error } = await supabase.from('collaboration_posts').insert({
        author_id: profile.id,
        title: title.trim(),
        description: description.trim(),
        category_id: categoryId,
        required_skills: skills, // Supabase parses string[] to jsonb automatically
        team_size: teamSizeNum,
        deadline: deadline.toISOString(),
        location_name: locationName.trim() || null,
        status: 'OPEN',
      });

      if (error) throw error;

      showAlert('Success', 'Your collaboration post has been created!');
      router.back();

    } catch (error: any) {
      console.error(error);
      showAlert('Error', error.message || 'Failed to create post.');
    } finally {
      setLoading(false);
    }
  };

  const selectedCategoryName = categories.find(c => c.id === categoryId)?.name || 'Select a Category';

  return (
    <Animated.View entering={SlideInRight} exiting={SlideOutRight} style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={{ paddingTop: insets.top, paddingHorizontal: spacing.md, paddingBottom: spacing.sm, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceElevated, zIndex: 10 }}>
        <TouchableOpacity onPress={() => router.back()} style={{ padding: spacing.sm, marginLeft: -spacing.sm }}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[typography.h3, { color: colors.text, marginLeft: spacing.sm }]}>Create Post</Text>
      </View>

      <KeyboardAvoidingView 
        style={{ flex: 1 }} 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: insets.bottom + spacing.xxl }} keyboardShouldPersistTaps="handled">
        
        {/* Title */}
        <View style={styles.inputGroup}>
          <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Title *</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
            placeholder="E.g., Need a React Native Developer"
            placeholderTextColor={colors.textSecondary}
            value={title}
            onChangeText={setTitle}
          />
        </View>

        {/* Description */}
        <View style={styles.inputGroup}>
          <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Description *</Text>
          <TextInput
            style={[styles.textArea, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
            placeholder="Describe the project and what you are looking for..."
            placeholderTextColor={colors.textSecondary}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            value={description}
            onChangeText={setDescription}
          />
        </View>

        {/* Category */}
        <View style={styles.inputGroup}>
          <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Category *</Text>
          <TouchableOpacity 
            style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
            onPress={() => setCategoryModalVisible(true)}
          >
            <Text style={[typography.body, { color: categoryId ? colors.text : colors.textSecondary }]}>
              {fetchingCategories ? 'Loading...' : selectedCategoryName}
            </Text>
            <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Required Skills */}
        <View style={styles.inputGroup}>
          <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Required Skills *</Text>
          
          <View style={styles.skillsContainer}>
            {skills.map((skill, idx) => (
              <View key={idx} style={[styles.skillChip, { backgroundColor: colors.primarySoft, borderRadius: radii.full }]}>
                <Text style={[typography.caption, { color: colors.primary, fontWeight: '500' }]}>{skill}</Text>
                <TouchableOpacity onPress={() => handleRemoveSkill(skill)} style={{ marginLeft: 6 }}>
                  <Ionicons name="close-circle" size={16} color={colors.primary} />
                </TouchableOpacity>
              </View>
            ))}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: skills.length > 0 ? spacing.sm : 0 }}>
            <TextInput
              style={[styles.input, { flex: 1, backgroundColor: colors.surface, color: colors.text, borderColor: colors.border, borderRadius: radii.md, borderTopRightRadius: 0, borderBottomRightRadius: 0 }]}
              placeholder="Add a skill (e.g. Node.js)"
              placeholderTextColor={colors.textSecondary}
              value={skillInput}
              onChangeText={setSkillInput}
              onSubmitEditing={handleAddSkill}
            />
            <TouchableOpacity 
              style={[styles.addBtn, { backgroundColor: colors.primary, borderTopRightRadius: radii.md, borderBottomRightRadius: radii.md }]}
              onPress={handleAddSkill}
            >
              <Ionicons name="add" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Row: Team Size & Deadline */}
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Team Size *</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
              placeholder="e.g. 2"
              placeholderTextColor={colors.textSecondary}
              keyboardType="number-pad"
              value={teamSize}
              onChangeText={setTeamSize}
            />
          </View>

          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Deadline *</Text>
            <TouchableOpacity 
              style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md, justifyContent: 'center' }]}
              onPress={() => setShowDatePicker(true)}
            >
              <Text style={[typography.body, { color: colors.text }]}>
                {deadline.toLocaleDateString()}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Location */}
        <View style={styles.inputGroup}>
          <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Location (Optional)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
            placeholder="e.g., Campus Library or Remote"
            placeholderTextColor={colors.textSecondary}
            value={locationName}
            onChangeText={setLocationName}
          />
        </View>

        {/* Submit Button */}
        <AnimatedButton 
          style={[styles.submitBtn, { backgroundColor: colors.primary, borderRadius: radii.md, marginTop: spacing.md }]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={[typography.body, { color: '#fff', fontWeight: 'bold' }]}>Post Collaboration</Text>
          )}
        </AnimatedButton>

        </ScrollView>
      </KeyboardAvoidingView>

      {/* Date Picker Modal/Component */}
      {showDatePicker && (
        <DateTimePicker
          value={deadline}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleDateChange}
          minimumDate={new Date()}
        />
      )}

      {/* Custom Category Picker Modal */}
      <Modal visible={categoryModalVisible} transparent animationType="slide">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setCategoryModalVisible(false)}>
          <View style={[styles.modalContent, { backgroundColor: colors.surfaceElevated, borderTopLeftRadius: radii.lg, borderTopRightRadius: radii.lg, paddingBottom: insets.bottom + spacing.md }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[typography.h3, { color: colors.text }]}>Select Category</Text>
              <TouchableOpacity onPress={() => setCategoryModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {categories.map(cat => (
                <TouchableOpacity 
                  key={cat.id} 
                  style={[styles.modalItem, { borderBottomColor: colors.border }]}
                  onPress={() => {
                    setCategoryId(cat.id);
                    setCategoryModalVisible(false);
                  }}
                >
                  <Text style={[typography.body, { color: categoryId === cat.id ? colors.primary : colors.text, fontWeight: categoryId === cat.id ? '600' : '400' }]}>
                    {cat.name}
                  </Text>
                  {categoryId === cat.id && <Ionicons name="checkmark" size={20} color={colors.primary} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

    </Animated.View>
  );
}

const styles = StyleSheet.create({
  inputGroup: {
    marginBottom: 20,
  },
  input: {
    height: 48,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  textArea: {
    height: 120,
    borderWidth: 1,
    padding: 16,
  },
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  skillChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  addBtn: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitBtn: {
    height: 54,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    maxHeight: '70%',
    paddingTop: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  modalItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
  }
});
