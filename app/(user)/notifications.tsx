import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/useTheme';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { supabase } from '@/services/supabase';
import { useAuth } from '@/context/AuthContext';
import { Notification } from '@/types/database.types';
// @ts-ignore
import { LegendList } from '@legendapp/list/react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

const NotificationItem = ({ 
  item, 
  onDismiss 
}: { 
  item: Notification; 
  onDismiss: (id: string) => void 
}) => {
  const { colors, typography, spacing } = useTheme();
  const router = useRouter();

  const translateX = useSharedValue(0);
  const itemHeight = useSharedValue<number | undefined>(undefined);
  const opacity = useSharedValue(1);

  const panGesture = Gesture.Pan()
    .activeOffsetX([-20, 20])
    .onUpdate((event) => {
      // Only allow swipe left
      if (event.translationX < 0) {
        translateX.value = event.translationX;
      }
    })
    .onEnd((event) => {
      if (event.translationX < -100) {
        // Dismiss
        translateX.value = withTiming(-500, { duration: 200 });
        opacity.value = withTiming(0, { duration: 200 });
        itemHeight.value = withTiming(0, { duration: 200 }, () => {
          runOnJS(onDismiss)(item.id);
        });
      } else {
        // Snap back
        translateX.value = withTiming(0, { duration: 200 });
      }
    });

  const containerStyle = useAnimatedStyle(() => ({
    height: itemHeight.value,
    opacity: opacity.value,
  }));

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const getIconName = (type: string) => {
    switch(type) {
      case 'new_application': return 'document-text-outline';
      case 'new_message': return 'chatbubbles-outline';
      case 'post_status_change': return 'megaphone-outline';
      case 'endorsement_received': return 'star-outline';
      case 'report_resolved': return 'shield-checkmark-outline';
      default: return 'notifications-outline';
    }
  };

  const handlePress = async () => {
    if (!item.is_read) {
      await supabase.from('notifications').update({ is_read: true }).eq('id', item.id);
    }
    if (item.type === 'new_message' && item.related_id) {
      router.push(`/chat/${item.related_id}` as any);
    } else if (item.type === 'new_application' && item.related_id) {
      router.push(`/post-detail/${item.related_id}` as any);
    } else if (item.type === 'post_status_change' && item.related_id) {
      router.push(`/post-detail/${item.related_id}` as any);
    }
  };

  return (
    <Animated.View style={[containerStyle]}>
      {/* Background Delete View */}
      <View style={[styles.deleteBackground, { backgroundColor: colors.error }]}>
        <Ionicons name="trash-outline" size={24} color="#FFF" />
      </View>

      <GestureDetector gesture={panGesture}>
        <Animated.View style={[animatedStyle]}>
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={handlePress}
            style={[
              styles.itemContainer,
              { 
                backgroundColor: item.is_read ? colors.background : colors.surfaceElevated,
                borderBottomColor: colors.border
              }
            ]}
          >
            <View style={[styles.iconContainer, { backgroundColor: colors.surface }]}>
              <Ionicons name={getIconName(item.type) as any} size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[typography.body, { color: colors.text, fontWeight: item.is_read ? '400' : '600' }]}>{item.title}</Text>
              <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>{item.body}</Text>
            </View>
            {!item.is_read && <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />}
          </TouchableOpacity>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
};

export default function NotificationsScreen() {
  const { colors, typography, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile } = useAuth();
  const currentUserId = profile?.id;

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifications = useCallback(async () => {
    if (!currentUserId) return;
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', currentUserId)
        .is('deleted_at', null)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setNotifications((data as Notification[]) || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [currentUserId]);

  useEffect(() => {
    fetchNotifications();

    // Mark all unread notifications as read when the page is opened
    const markAllRead = async () => {
      if (!currentUserId) return;
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', currentUserId)
        .eq('is_read', false);
      if (error) console.error('Error marking read:', error);
    };
    markAllRead();

    if (currentUserId) {
      const sub = supabase.channel(`notifications_channel_${Date.now()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${currentUserId}` }, () => {
          fetchNotifications();
        })
        .subscribe();

      return () => {
        supabase.removeChannel(sub);
      };
    }
  }, [currentUserId, fetchNotifications]);

  const handleDismiss = async (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
    
    // Soft delete & mark read
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true, deleted_at: new Date().toISOString() })
      .eq('id', id);
    if (error) console.error('Error dismissing:', error);
  };

  const renderItem = ({ item }: { item: Notification }) => (
    <NotificationItem item={item} onDismiss={handleDismiss} />
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top, backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 8 }}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[typography.h3, { color: colors.text, flex: 1, marginLeft: 8 }]}>Notifications</Text>
      </View>

      {/* List */}
      <View style={{ flex: 1 }}>
        {loading ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : notifications.length === 0 ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xxl }}>
            <Ionicons name="notifications-off-outline" size={64} color={colors.border} />
            <Text style={[typography.h3, { color: colors.text, marginTop: spacing.md }]}>All Caught Up</Text>
            <Text style={[typography.body, { color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm }]}>
              You have no new notifications right now.
            </Text>
          </View>
        ) : (
          <LegendList
            data={notifications}
            renderItem={renderItem}
            keyExtractor={(item: Notification) => item.id}
            estimatedItemSize={80}
            contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  deleteBackground: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 24,
  },
  itemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginLeft: 12,
  }
});
