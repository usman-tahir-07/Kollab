import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LegendList } from '@legendapp/list/react-native';
import Swipeable from 'react-native-gesture-handler/Swipeable';

import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { FeedPost } from '@/types/database.types';
import { PostCard } from '@/components/PostCard';
import { SkeletonPostCard } from '@/components/SkeletonPostCard';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useCustomAlert } from '@/context/CustomAlertContext';

const PAGE_SIZE = 10;

export default function FeedScreen() {
  const { colors, typography, radii, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showAlert } = useCustomAlert();

  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const fetchPosts = async (pageIndex: number, isRefresh = false) => {
    try {
      const from = pageIndex * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      const { data, error } = await supabase
        .from('collaboration_posts')
        .select(`
          *,
          profiles:author_id ( full_name, avatar_url ),
          skill_categories ( name ),
          post_applications ( count )
        `)
        .eq('status', 'OPEN')
        .order('created_at', { ascending: false })
        .range(from, to);

      if (error) throw error;

      const sortedData = (data as unknown as FeedPost[]).sort((a, b) => {
        const aBoosted = a.is_boosted && a.boosted_until && new Date(a.boosted_until) > new Date();
        const bBoosted = b.is_boosted && b.boosted_until && new Date(b.boosted_until) > new Date();
        if (aBoosted && !bBoosted) return -1;
        if (!aBoosted && bBoosted) return 1;
        return 0;
      });

      if (isRefresh) {
        setPosts(sortedData);
      } else {
        setPosts(prev => {
          const existingIds = new Set(prev.map(p => p.id));
          const newPosts = sortedData.filter(p => !existingIds.has(p.id));
          return [...prev, ...newPosts];
        });
      }

      setHasMore(data.length === PAGE_SIZE);
    } catch (error) {
      console.error('Error fetching posts:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    // Get current user ID
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) setCurrentUserId(session.user.id);
    });

    fetchPosts(0, true);

    const channel = supabase
      .channel('public:collaboration_posts')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'collaboration_posts' },
        async (payload) => {
          const { data, error } = await supabase
            .from('collaboration_posts')
            .select(`*, profiles:author_id ( full_name, avatar_url ), skill_categories ( name ), post_applications ( count )`)
            .eq('id', payload.new.id)
            .single();
            
          if (!error && data) {
            setPosts(prev => [data as unknown as FeedPost, ...prev]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setPage(0);
    fetchPosts(0, true);
  }, []);

  const onEndReached = () => {
    if (!loading && !refreshing && hasMore) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchPosts(nextPage);
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      const { error } = await supabase
        .from('collaboration_posts')
        .update({ status: 'CLOSED' })
        .eq('id', postId);

      if (error) throw error;
      
      // Remove from list locally
      setPosts(prev => prev.filter(p => p.id !== postId));
    } catch (error: any) {
      showAlert('Error', error.message || 'Failed to delete post.');
    }
  };

  const confirmDelete = (postId: string) => {
    showAlert(
      'Delete Post',
      'Are you sure you want to delete this post?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => handleDeletePost(postId) }
      ]
    );
  };

  const renderItem = ({ item }: { item: FeedPost }) => {
    if (item.author_id === currentUserId) {
      const renderRightActions = () => (
        <TouchableOpacity 
          style={[styles.deleteButton, { backgroundColor: colors.error, borderRadius: radii.md, marginBottom: 16, marginRight: 16 }]}
          onPress={() => confirmDelete(item.id)}
        >
          <Ionicons name="trash" size={24} color="#fff" />
        </TouchableOpacity>
      );

      return (
        <Swipeable renderRightActions={renderRightActions}>
          <PostCard post={item} />
        </Swipeable>
      );
    }
    
    return <PostCard post={item} />;
  };

  if (loading && page === 0) {
    return (
      <Animated.View entering={FadeIn} style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
        <View style={{ padding: spacing.md }}>
          <Text style={[typography.h1, { color: colors.text }]}>Feed</Text>
        </View>
        <SkeletonPostCard />
        <SkeletonPostCard />
        <SkeletonPostCard />
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeIn} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingTop: insets.top, paddingHorizontal: spacing.md, paddingBottom: spacing.sm, backgroundColor: colors.background }}>
        <Text style={[typography.h1, { color: colors.text }]}>Collaboration Feed</Text>
        <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>Find your next project</Text>
      </View>

      <LegendList
        data={posts}
        estimatedItemSize={200}
        recycleItems={true}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.5}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100, paddingTop: spacing.md }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="document-text-outline" size={64} color={colors.textSecondary} style={{ opacity: 0.5 }} />
              <Text style={[typography.h3, { color: colors.text, marginTop: spacing.md }]}>No Posts Yet</Text>
              <Text style={[typography.body, { color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm }]}>
                Be the first to post a collaboration request!
              </Text>
            </View>
          ) : null
        }
      />

      <TouchableOpacity 
        style={[styles.fab, { backgroundColor: colors.primary, borderRadius: radii.full, bottom: insets.bottom + 80 }]}
        onPress={() => router.push('/create-post')}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={32} color="#fff" />
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
    paddingHorizontal: 32,
  },
  fab: {
    position: 'absolute',
    right: 20,
    width: 64,
    height: 64,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  deleteButton: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 80,
    height: '100%',
  }
});
