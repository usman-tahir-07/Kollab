import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { useDebounce } from '@/hooks/useDebounce';
import { UserCard } from '@/components/UserCard';
import { SkeletonUserCard } from '@/components/SkeletonUserCard';
import Animated, { FadeIn } from 'react-native-reanimated';
import { DiscoveryProfile, SkillCategory } from '@/types/database.types';
import { useCustomAlert } from '@/context/CustomAlertContext';
import { WeatherWidget } from '@/components/WeatherWidget';

const PAGE_SIZE = 10;

export default function DiscoveryScreen() {
  const { colors, typography, spacing, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile: currentUserProfile } = useAuth();
  const currentUserId = currentUserProfile?.id;
  const { showAlert } = useCustomAlert();

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 500);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  
  const [categories, setCategories] = useState<SkillCategory[]>([]);
  const [profiles, setProfiles] = useState<DiscoveryProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchingMore, setFetchingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);

  // Fetch Categories & Unread Count
  useEffect(() => {
    const fetchCategories = async () => {
      const { data } = await supabase.from('skill_categories').select('*').order('name');
      if (data) setCategories(data);
    };
    fetchCategories();
  }, []);

  const fetchUnread = useCallback(async () => {
    if (!currentUserId) return;
    const { count } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', currentUserId)
      .eq('is_read', false)
      .is('deleted_at', null);
    if (count !== null) setUnreadCount(count);
  }, [currentUserId]);

  useFocusEffect(
    useCallback(() => {
      fetchUnread();
    }, [fetchUnread])
  );

  useEffect(() => {
    if (!currentUserId) return;
    const sub = supabase.channel('discovery-notifications')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${currentUserId}` }, () => {
        fetchUnread();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(sub);
    };
  }, [currentUserId, fetchUnread]);

  const fetchProfiles = async (pageNumber: number, isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else if (pageNumber === 0) {
        setLoading(true);
      } else {
        setFetchingMore(true);
      }

      let query = supabase
        .from('profiles')
        .select(`
          id,
          full_name,
          email,
          role,
          bio,
          skill_category_id,
          contact_number,
          avatar_url,
          availability_status,
          rating_avg,
          rating_count,
          projects_completed,
          university_verified,
          created_at,
          updated_at,
          deleted_at,
          skill_categories ( name ),
          profile_skills ( skill_name, endorsement_count )
        `)
        .eq('role', 'STUDENT')
        .is('deleted_at', null)
        .order('created_at', { ascending: false });

      if (debouncedSearch) {
        query = query.ilike('full_name', `%${debouncedSearch}%`);
      }
      if (selectedCategory) {
        query = query.eq('skill_category_id', selectedCategory);
      }

      const from = pageNumber * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      const { data, error } = await query.range(from, to);

      if (error) throw error;

      const typedData = data as unknown as DiscoveryProfile[];

      if (isRefresh || pageNumber === 0) {
        setProfiles(typedData || []);
      } else {
        setProfiles(prev => [...prev, ...(typedData || [])]);
      }

      setHasMore(typedData?.length === PAGE_SIZE);
      setPage(pageNumber);
    } catch (error) {
      console.error('Error fetching profiles:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setFetchingMore(false);
    }
  };

  useEffect(() => {
    fetchProfiles(0);
  }, [debouncedSearch, selectedCategory]);

  const handleRefresh = useCallback(() => {
    fetchProfiles(0, true);
  }, [debouncedSearch, selectedCategory]);

  const handleEndReached = () => {
    if (hasMore && !fetchingMore && !loading) {
      fetchProfiles(page + 1);
    }
  };

  const handleContact = async (themId: string) => {
    try {
      const me = currentUserId;
      if (!me || !themId) return;
      if (me === themId) {
        showAlert('Oops', 'You cannot message yourself!');
        return;
      }

      // Find existing conversation
      const { data: existing } = await supabase
        .from('conversations')
        .select('id')
        .or(`and(participant_one_id.eq.${me},participant_two_id.eq.${themId}),and(participant_one_id.eq.${themId},participant_two_id.eq.${me})`)
        .single();

      if (existing) {
        router.push(`/chat/${existing.id}` as any);
        return;
      }

      // Create new conversation
      const { data: newConv, error } = await supabase
        .from('conversations')
        .insert({
          participant_one_id: me,
          participant_two_id: themId
        })
        .select('id')
        .single();

      if (error) throw error;
      if (newConv) {
        router.push(`/chat/${newConv.id}` as any);
      }
    } catch (error: any) {
      showAlert('Error', error.message || 'Failed to start conversation.');
    }
  };

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xxl, marginTop: 40 }}>
        <Ionicons name="search-outline" size={64} color={colors.border} />
        <Text style={[typography.h3, { color: colors.text, marginTop: spacing.md }]}>No Collaborators Found</Text>
        <Text style={[typography.body, { color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm }]}>
          Try adjusting your search or selecting a different category.
        </Text>
      </View>
    );
  };

  return (
    <Animated.View entering={FadeIn} style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      {/* Top App Header */}
      <View style={{ paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.sm, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={[typography.h2, { color: colors.text, fontWeight: 'bold' }]}>Kollab</Text>
        <TouchableOpacity onPress={() => router.push('/notifications')} style={{ position: 'relative', padding: 4 }}>
          <Ionicons name="notifications-outline" size={26} color={colors.text} />
          {unreadCount > 0 && (
            <View style={{ position: 'absolute', top: 4, right: 4, backgroundColor: colors.error, width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: colors.background }} />
          )}
        </TouchableOpacity>
      </View>

      {/* Weather Widget */}
      <WeatherWidget />

      {/* Search Header */}
      <View style={{ paddingHorizontal: spacing.md, marginBottom: spacing.md }}>
        <View style={[styles.searchContainer, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderRadius: radii.full }]}>
          <Ionicons name="search" size={20} color={colors.textSecondary} style={{ marginRight: 8 }} />
          <TextInput
            style={[typography.body, { flex: 1, color: colors.text }]}
            placeholder="Search students or skills..."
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

      {/* Categories Filter */}
      <View style={{ marginBottom: spacing.md }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.md, gap: spacing.sm }}>
          <TouchableOpacity
            style={[
              styles.chip,
              { borderRadius: radii.full, backgroundColor: selectedCategory === null ? colors.primary : colors.surface, borderColor: selectedCategory === null ? colors.primary : colors.border }
            ]}
            onPress={() => setSelectedCategory(null)}
          >
            <Text style={[typography.bodySmall, { color: selectedCategory === null ? '#fff' : colors.text }]}>All</Text>
          </TouchableOpacity>
          
          {categories.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[
                styles.chip,
                { borderRadius: radii.full, backgroundColor: selectedCategory === cat.id ? colors.primary : colors.surface, borderColor: selectedCategory === cat.id ? colors.primary : colors.border }
              ]}
              onPress={() => setSelectedCategory(cat.id)}
            >
              <Text style={[typography.bodySmall, { color: selectedCategory === cat.id ? '#fff' : colors.text }]}>{cat.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* FlashList */}
      <View style={{ flex: 1, paddingHorizontal: spacing.md }}>
        {loading && page === 0 ? (
          <>
            <SkeletonUserCard />
            <SkeletonUserCard />
            <SkeletonUserCard />
          </>
        ) : (
          <FlashList
            data={profiles}
            renderItem={({ item }) => (
              <UserCard
                profile={item}
                onPressProfile={(id) => router.push(`/skill-detail/${id}` as any)}
                onPressContact={handleContact}
              />
            )}
            // @ts-ignore
            estimatedItemSize={200}
            onEndReached={handleEndReached}
            onEndReachedThreshold={0.5}
            onRefresh={handleRefresh}
            refreshing={refreshing}
            ListEmptyComponent={renderEmpty}
            ListFooterComponent={fetchingMore ? <ActivityIndicator size="small" color={colors.primary} style={{ padding: spacing.md }} /> : null}
            contentContainerStyle={{ paddingBottom: insets.bottom + 90 }} // Account for tab bar
          />
        )}
      </View>

      {/* FAB */}
      <TouchableOpacity 
        style={[styles.fab, { backgroundColor: colors.primary }]}
        onPress={() => router.push('/(user)/nearby-collaborators')}
      >
        <Ionicons name="map" size={24} color="#fff" />
      </TouchableOpacity>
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
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
});
