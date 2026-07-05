import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ActivityIndicator, Modal, ScrollView, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import Animated, { FadeIn, SlideInDown, SlideOutDown } from 'react-native-reanimated';

import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { useDebounce } from '@/hooks/useDebounce';
import { SkeletonUserCard } from '@/components/SkeletonUserCard';
import { useCustomAlert } from '@/context/CustomAlertContext';

const PAGE_SIZE = 15;

export default function AdminUsersScreen() {
  const { colors, typography, spacing, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const { showAlert } = useCustomAlert();

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 500);

  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchingMore, setFetchingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);

  // Modal state
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchUsers = async (pageNumber: number, isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else if (pageNumber === 0) setLoading(true);
      else setFetchingMore(true);

      let query = supabase
        .from('profiles')
        .select(`
          id, full_name, email, role, bio, contact_number, avatar_url, created_at, deleted_at, university_verified,
          skill_categories ( name )
        `)
        // Intentionally fetching deleted_at rows to show suspended users
        .order('created_at', { ascending: false });

      if (debouncedSearch) {
        // Search by name or email
        query = query.or(`full_name.ilike.%${debouncedSearch}%,email.ilike.%${debouncedSearch}%`);
      }

      const from = pageNumber * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      const { data, error } = await query.range(from, to);

      if (error) throw error;

      if (isRefresh || pageNumber === 0) {
        setUsers(data || []);
      } else {
        setUsers(prev => [...prev, ...(data || [])]);
      }

      setHasMore(data?.length === PAGE_SIZE);
      setPage(pageNumber);
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setFetchingMore(false);
    }
  };

  useEffect(() => {
    fetchUsers(0);
  }, [debouncedSearch]);

  const handleRefresh = useCallback(() => {
    fetchUsers(0, true);
  }, [debouncedSearch]);

  const handleEndReached = () => {
    if (hasMore && !fetchingMore && !loading) {
      fetchUsers(page + 1);
    }
  };

  const toggleSuspend = async () => {
    if (!selectedUser) return;
    
    const isSuspended = !!selectedUser.deleted_at;
    const actionName = isSuspended ? 'Reinstate' : 'Suspend';
    
    showAlert(
      `${actionName} User`,
      `Are you sure you want to ${actionName.toLowerCase()} ${selectedUser.full_name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: actionName,
          style: isSuspended ? 'default' : 'destructive',
          onPress: async () => {
            setActionLoading(true);
            try {
              const newDeletedAt = isSuspended ? null : new Date().toISOString();
              
              const { error } = await supabase
                .from('profiles')
                .update({ deleted_at: newDeletedAt })
                .eq('id', selectedUser.id);
                
              if (error) throw error;
              
              // Update local state
              const updatedUser = { ...selectedUser, deleted_at: newDeletedAt };
              setSelectedUser(updatedUser);
              setUsers(prev => prev.map(u => u.id === updatedUser.id ? updatedUser : u));
              
              showAlert('Success', `User has been ${isSuspended ? 'reinstated' : 'suspended'}.`);
            } catch (err: any) {
              showAlert('Error', err.message || `Failed to ${actionName.toLowerCase()} user.`);
            } finally {
              setActionLoading(false);
            }
          }
        }
      ]
    );
  };

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xxl, marginTop: 40 }}>
        <Ionicons name="people-outline" size={64} color={colors.border} />
        <Text style={[typography.h3, { color: colors.text, marginTop: spacing.md }]}>No Users Found</Text>
      </View>
    );
  };

  const renderAdminUserCard = ({ item }: { item: any }) => {
    const isSuspended = !!item.deleted_at;
    
    return (
      <TouchableOpacity
        onPress={() => setSelectedUser(item)}
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.lg,
            padding: spacing.md,
            marginBottom: spacing.md,
            opacity: isSuspended ? 0.6 : 1,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          {item.avatar_url ? (
            <Image 
              source={{ uri: item.avatar_url }} 
              style={[styles.avatar, { borderRadius: radii.full, backgroundColor: colors.border }]} 
            />
          ) : (
            <View style={[styles.avatarFallback, { backgroundColor: colors.primarySoft, borderRadius: radii.full }]}>
              <Text style={[typography.h3, { color: colors.primary }]}>
                {item.full_name?.charAt(0).toUpperCase() || '?'}
              </Text>
            </View>
          )}
          
          <View style={styles.cardInfo}>
            <Text style={[typography.h3, { color: colors.text }]} numberOfLines={1}>{item.full_name}</Text>
            <Text style={[typography.bodySmall, { color: colors.textSecondary }]} numberOfLines={1}>{item.email}</Text>
          </View>

          <View style={{ alignItems: 'flex-end' }}>
            <View style={[styles.roleBadge, { backgroundColor: item.role === 'ADMIN' ? 'rgba(139, 92, 246, 0.1)' : colors.primarySoft }]}>
              <Text style={[typography.caption, { color: item.role === 'ADMIN' ? '#8B5CF6' : colors.primary, fontWeight: '600' }]}>
                {item.role}
              </Text>
            </View>
            {isSuspended && (
              <Text style={[typography.caption, { color: colors.error, marginTop: 4, fontWeight: 'bold' }]}>SUSPENDED</Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <Animated.View entering={FadeIn} style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      {/* Header */}
      <View style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.sm }}>
        <Text style={[typography.h1, { color: colors.text }]}>Users Management</Text>
      </View>

      {/* Search */}
      <View style={{ paddingHorizontal: spacing.md, marginBottom: spacing.md }}>
        <View style={[styles.searchContainer, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderRadius: radii.full }]}>
          <Ionicons name="search" size={20} color={colors.textSecondary} style={{ marginRight: 8 }} />
          <TextInput
            style={[typography.body, { flex: 1, color: colors.text }]}
            placeholder="Search by name or email..."
            placeholderTextColor={colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* List */}
      <View style={{ flex: 1, paddingHorizontal: spacing.md }}>
        {loading && page === 0 ? (
          <>
            <SkeletonUserCard />
            <SkeletonUserCard />
            <SkeletonUserCard />
          </>
        ) : (
          <FlashList
            data={users}
            renderItem={renderAdminUserCard}
            // @ts-ignore
            estimatedItemSize={80}
            onEndReached={handleEndReached}
            onEndReachedThreshold={0.5}
            onRefresh={handleRefresh}
            refreshing={refreshing}
            ListEmptyComponent={renderEmpty}
            ListFooterComponent={fetchingMore ? <ActivityIndicator size="small" color={colors.primary} style={{ padding: spacing.md }} /> : null}
            contentContainerStyle={{ paddingBottom: insets.bottom + 90 }}
          />
        )}
      </View>

      {/* User Detail Modal */}
      <Modal visible={!!selectedUser} transparent animationType="none" onRequestClose={() => setSelectedUser(null)}>
        {selectedUser && (
          <View style={styles.modalOverlay}>
            <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setSelectedUser(null)} />
            
            <Animated.View 
              entering={SlideInDown.springify()} 
              exiting={SlideOutDown}
              style={[
                styles.modalContent, 
                { backgroundColor: colors.surfaceElevated, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl, paddingBottom: insets.bottom + spacing.md }
              ]}
            >
              <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
                <Text style={[typography.h3, { color: colors.text }]}>User Profile</Text>
                <TouchableOpacity onPress={() => setSelectedUser(null)} style={{ padding: spacing.xs }}>
                  <Ionicons name="close" size={24} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView contentContainerStyle={{ padding: spacing.md }}>
                <View style={{ alignItems: 'center', marginBottom: spacing.md }}>
                  {selectedUser.avatar_url ? (
                    <Image source={{ uri: selectedUser.avatar_url }} style={[styles.modalAvatar, { borderRadius: radii.full, backgroundColor: colors.border }]} />
                  ) : (
                    <View style={[styles.modalAvatar, { backgroundColor: colors.primarySoft, borderRadius: radii.full, justifyContent: 'center', alignItems: 'center' }]}>
                      <Text style={[typography.h1, { color: colors.primary }]}>{selectedUser.full_name?.charAt(0).toUpperCase() || '?'}</Text>
                    </View>
                  )}
                  <Text style={[typography.h2, { color: colors.text, marginTop: spacing.md }]}>{selectedUser.full_name}</Text>
                  <Text style={[typography.body, { color: colors.textSecondary }]}>{selectedUser.email}</Text>
                  
                  {!!selectedUser.deleted_at && (
                    <View style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, marginTop: 8 }}>
                      <Text style={[typography.caption, { color: colors.error, fontWeight: 'bold' }]}>ACCOUNT SUSPENDED</Text>
                    </View>
                  )}
                </View>

                <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                  <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>Role</Text>
                  <Text style={[typography.body, { color: colors.text, fontWeight: '600' }]}>{selectedUser.role}</Text>
                </View>

                <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                  <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>Category</Text>
                  <Text style={[typography.body, { color: colors.text }]}>{selectedUser.skill_categories?.name || 'N/A'}</Text>
                </View>

                <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                  <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>Joined</Text>
                  <Text style={[typography.body, { color: colors.text }]}>{new Date(selectedUser.created_at).toLocaleDateString()}</Text>
                </View>

                <View style={{ marginTop: spacing.xl }}>
                  <TouchableOpacity 
                    style={[
                      styles.actionBtn, 
                      { 
                        backgroundColor: !!selectedUser.deleted_at ? colors.success : colors.error,
                        borderRadius: radii.md 
                      }
                    ]}
                    onPress={toggleSuspend}
                    disabled={actionLoading || selectedUser.role === 'ADMIN'}
                  >
                    {actionLoading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={[typography.body, { color: '#fff', fontWeight: 'bold' }]}>
                        {!!selectedUser.deleted_at ? 'Reinstate Account' : 'Suspend Account'}
                      </Text>
                    )}
                  </TouchableOpacity>
                  
                  {selectedUser.role === 'ADMIN' && (
                    <Text style={[typography.caption, { color: colors.textSecondary, textAlign: 'center', marginTop: 8 }]}>
                      You cannot suspend another Admin from the app.
                    </Text>
                  )}
                </View>

              </ScrollView>
            </Animated.View>
          </View>
        )}
      </Modal>

    </Animated.View>
  );
}

const styles = StyleSheet.create({
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 48,
    borderWidth: 1,
  },
  card: {
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    marginRight: 12,
  },
  avatarFallback: {
    width: 48,
    height: 48,
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardInfo: {
    flex: 1,
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalAvatar: {
    width: 80,
    height: 80,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  actionBtn: {
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  }
});
