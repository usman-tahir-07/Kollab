import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, RefreshControl, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { FlashList } from '@shopify/flash-list';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Skeleton } from '@/components/Skeleton';
import { useAuth } from '@/context/AuthContext';

import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { Conversation, Message } from '@/types/database.types';

type ConversationWithDetails = Conversation & {
  participant_one: { id: string; full_name: string; avatar_url: string | null } | null;
  participant_two: { id: string; full_name: string; avatar_url: string | null } | null;
  messages: Message[];
};

export default function MessagesScreen() {
  const { colors, typography, spacing, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile } = useAuth();

  const [conversations, setConversations] = useState<ConversationWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const fetchConversations = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('conversations')
        .select(`
          id, participant_one_id, participant_two_id, last_message_at, created_at,
          participant_one:profiles!conversations_participant_one_id_fkey(id, full_name, avatar_url),
          participant_two:profiles!conversations_participant_two_id_fkey(id, full_name, avatar_url),
          messages(content, created_at, is_read, sender_id)
        `)
        .or(`participant_one_id.eq.${userId},participant_two_id.eq.${userId}`)
        .order('last_message_at', { ascending: false })
        .order('created_at', { foreignTable: 'messages', ascending: false })
        .limit(1, { foreignTable: 'messages' });

      if (error) throw error;
      setConversations(data as unknown as ConversationWithDetails[]);
    } catch (error) {
      console.error('Error fetching conversations:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (profile?.id) {
      setCurrentUserId(profile.id);
      fetchConversations(profile.id);
    }
  }, [profile?.id]);

  const onRefresh = useCallback(() => {
    if (currentUserId) {
      setRefreshing(true);
      fetchConversations(currentUserId);
    }
  }, [currentUserId]);

  const renderItem = ({ item }: { item: ConversationWithDetails }) => {
    const otherUser = item.participant_one_id === currentUserId ? item.participant_two : item.participant_one;
    const latestMessage = item.messages?.[0];
    
    // Fallback if no message yet
    const previewText = latestMessage?.content || 'New conversation started';
    const isUnread = latestMessage && !latestMessage.is_read && latestMessage.sender_id !== currentUserId;
    
    const timeDisplay = latestMessage?.created_at 
      ? new Date(latestMessage.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';

    return (
      <TouchableOpacity 
        style={[styles.convCard, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
        activeOpacity={0.7}
        onPress={() => router.push(`/chat/${item.id}` as any)}
      >
        <Image 
          source={{ uri: otherUser?.avatar_url || 'https://via.placeholder.com/150' }} 
          style={[styles.avatar, { borderRadius: radii.full, backgroundColor: colors.border }]} 
        />
        <View style={styles.cardContent}>
          <View style={styles.cardHeader}>
            <Text style={[typography.body, { color: colors.text, fontWeight: isUnread ? 'bold' : 'normal' }]}>
              {otherUser?.full_name || 'Unknown User'}
            </Text>
            <Text style={[typography.caption, { color: isUnread ? colors.primary : colors.textSecondary, fontWeight: isUnread ? 'bold' : 'normal' }]}>
              {timeDisplay}
            </Text>
          </View>
          <View style={styles.cardFooter}>
            <Text style={[typography.bodySmall, { color: isUnread ? colors.text : colors.textSecondary, flex: 1, fontWeight: isUnread ? '600' : 'normal' }]} numberOfLines={1}>
              {previewText}
            </Text>
            {isUnread && (
              <View style={[styles.unreadBadge, { backgroundColor: colors.primary, borderRadius: radii.full }]} />
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <Animated.View entering={FadeIn} style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
        <View style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.sm }}>
          <Text style={[typography.h1, { color: colors.text }]}>Messages</Text>
        </View>
        <View style={{ flex: 1 }}>
          {[1, 2, 3, 4, 5].map(i => (
            <View key={i} style={[styles.convCard, { borderBottomColor: colors.border }]}>
              <Skeleton width={56} height={56} borderRadius={radii.full} />
              <View style={styles.cardContent}>
                <View style={styles.cardHeader}>
                  <Skeleton width={120} height={16} />
                  <Skeleton width={40} height={12} />
                </View>
                <View style={[styles.cardFooter, { marginTop: 8 }]}>
                  <Skeleton width="80%" height={14} />
                </View>
              </View>
            </View>
          ))}
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeIn} style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.sm }}>
        <Text style={[typography.h1, { color: colors.text }]}>Messages</Text>
      </View>

      <FlashList
        data={conversations}
        // @ts-ignore
        estimatedItemSize={80}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + 90 }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="chatbubbles-outline" size={64} color={colors.textSecondary} style={{ opacity: 0.5 }} />
            <Text style={[typography.h3, { color: colors.text, marginTop: spacing.md }]}>No conversations yet</Text>
            <Text style={[typography.body, { color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm }]}>
              Start a chat from a user's skill profile.
            </Text>
          </View>
        }
      />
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
  convCard: {
    flexDirection: 'row',
    padding: 16,
    borderBottomWidth: 1,
    alignItems: 'center',
  },
  avatar: {
    width: 56,
    height: 56,
  },
  cardContent: {
    flex: 1,
    marginLeft: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  unreadBadge: {
    width: 10,
    height: 10,
    marginLeft: 8,
  }
});
