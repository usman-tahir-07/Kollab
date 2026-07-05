import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ActivityIndicator, Modal, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, SlideInDown, SlideOutDown } from 'react-native-reanimated';

import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { SkillCategory } from '@/types/database.types';
import { AnimatedButton } from '@/components/AnimatedButton';
import { useCustomAlert } from '@/context/CustomAlertContext';

export default function AdminCategoriesScreen() {
  const { colors, typography, spacing, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const { showAlert } = useCustomAlert();

  const [categories, setCategories] = useState<SkillCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState<SkillCategory | null>(null);
  const [formName, setFormName] = useState('');
  const [formIcon, setFormIcon] = useState('code-slash'); // default fallback icon
  const [saving, setSaving] = useState(false);

  const fetchCategories = async () => {
    try {
      const { data, error } = await supabase
        .from('skill_categories')
        .select('*')
        .is('deleted_at', null)
        .order('name', { ascending: true });

      if (error) throw error;
      setCategories(data || []);
    } catch (error) {
      console.error('Error fetching categories:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchCategories();
  }, []);

  const openModal = (category?: SkillCategory) => {
    if (category) {
      setEditingCategory(category);
      setFormName(category.name);
      setFormIcon(category.icon || 'code-slash');
    } else {
      setEditingCategory(null);
      setFormName('');
      setFormIcon('code-slash');
    }
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setEditingCategory(null);
    setFormName('');
  };

  const handleSave = async () => {
    const trimmedName = formName.trim();
    if (!trimmedName) {
      showAlert('Validation', 'Category name is required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: trimmedName,
        icon: formIcon.trim(),
        updated_at: new Date().toISOString()
      };

      if (editingCategory) {
        // Update
        const { error } = await supabase
          .from('skill_categories')
          .update(payload)
          .eq('id', editingCategory.id);
        if (error) throw error;
        
        setCategories(prev => prev.map(c => c.id === editingCategory.id ? { ...c, ...payload } : c));
      } else {
        // Insert
        const { data, error } = await supabase
          .from('skill_categories')
          .insert({ ...payload, created_at: payload.updated_at })
          .select()
          .single();
        if (error) throw error;
        
        if (data) {
          setCategories(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
        }
      }
      closeModal();
    } catch (err: any) {
      showAlert('Error', err.message || 'Failed to save category.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string, name: string) => {
    showAlert(
      'Delete Category',
      `Are you sure you want to delete "${name}"? This will not delete the users who selected it, but it will no longer be available as an option.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('skill_categories')
                .update({ deleted_at: new Date().toISOString() })
                .eq('id', id);
                
              if (error) throw error;
              setCategories(prev => prev.filter(c => c.id !== id));
            } catch (err: any) {
              showAlert('Error', err.message || 'Failed to delete category.');
            }
          }
        }
      ]
    );
  };

  const renderCategoryCard = ({ item }: { item: SkillCategory }) => {
    return (
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md, marginBottom: spacing.md }]}>
        <View style={[styles.iconContainer, { backgroundColor: colors.primarySoft, borderRadius: radii.md }]}>
          <Ionicons name={(item.icon as any) || 'code-slash'} size={24} color={colors.primary} />
        </View>
        <View style={styles.cardInfo}>
          <Text style={[typography.h3, { color: colors.text }]}>{item.name}</Text>
        </View>
        <View style={styles.cardActions}>
          <TouchableOpacity onPress={() => openModal(item)} style={styles.actionIcon}>
            <Ionicons name="pencil" size={20} color={colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleDelete(item.id, item.name)} style={styles.actionIcon}>
            <Ionicons name="trash" size={20} color={colors.error} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <Animated.View entering={FadeIn} style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      {/* Header */}
      <View style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.sm, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View>
          <Text style={[typography.h1, { color: colors.text }]}>Categories</Text>
          <Text style={[typography.body, { color: colors.textSecondary, marginTop: 4 }]}>Manage skill categories</Text>
        </View>
        <TouchableOpacity 
          style={[styles.addBtn, { backgroundColor: colors.primary, borderRadius: radii.full }]}
          onPress={() => openModal()}
        >
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* List */}
      <View style={{ flex: 1, paddingHorizontal: spacing.md, marginTop: spacing.md }}>
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : (
          <FlashList
            data={categories}
            renderItem={renderCategoryCard}
            // @ts-ignore
            estimatedItemSize={80}
            onRefresh={handleRefresh}
            refreshing={refreshing}
            ListEmptyComponent={() => (
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xxl, marginTop: 40 }}>
                <Ionicons name="grid-outline" size={64} color={colors.border} />
                <Text style={[typography.body, { color: colors.textSecondary, marginTop: spacing.md }]}>No categories found</Text>
              </View>
            )}
            contentContainerStyle={{ paddingBottom: insets.bottom + 90 }}
          />
        )}
      </View>

      {/* Edit/Create Modal */}
      <Modal visible={modalVisible} transparent animationType="none" onRequestClose={closeModal}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={closeModal} />
          
          <Animated.View 
            entering={SlideInDown.springify()} 
            exiting={SlideOutDown}
            style={[
              styles.modalContent, 
              { backgroundColor: colors.surfaceElevated, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl, paddingBottom: insets.bottom + spacing.md }
            ]}
          >
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[typography.h3, { color: colors.text }]}>
                {editingCategory ? 'Edit Category' : 'New Category'}
              </Text>
              <TouchableOpacity onPress={closeModal} style={{ padding: spacing.xs }}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={{ padding: spacing.md }}>
              <View style={styles.inputGroup}>
                <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Category Name</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
                  placeholder="e.g. Software Development"
                  placeholderTextColor={colors.textSecondary}
                  value={formName}
                  onChangeText={setFormName}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[typography.bodySmall, { color: colors.text, marginBottom: spacing.xs }]}>Icon Name (Ionicons)</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={[styles.iconPreview, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md }]}>
                    <Ionicons name={(formIcon as any) || 'help'} size={24} color={colors.text} />
                  </View>
                  <TextInput
                    style={[styles.input, { flex: 1, backgroundColor: colors.surface, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
                    placeholder="e.g. code-slash"
                    placeholderTextColor={colors.textSecondary}
                    value={formIcon}
                    onChangeText={setFormIcon}
                    autoCapitalize="none"
                  />
                </View>
                <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>
                  Use standard Ionicons names (e.g., brush, construct, color-palette)
                </Text>
              </View>

              <AnimatedButton 
                style={[styles.saveBtn, { backgroundColor: colors.primary, borderRadius: radii.md, marginTop: spacing.md }]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={[typography.body, { color: '#fff', fontWeight: 'bold' }]}>Save Category</Text>
                )}
              </AnimatedButton>
            </View>
          </Animated.View>
        </View>
      </Modal>

    </Animated.View>
  );
}

const styles = StyleSheet.create({
  addBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
  },
  iconContainer: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  cardInfo: {
    flex: 1,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionIcon: {
    padding: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  inputGroup: {
    marginBottom: 20,
  },
  input: {
    height: 48,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  iconPreview: {
    width: 48,
    height: 48,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtn: {
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  }
});
