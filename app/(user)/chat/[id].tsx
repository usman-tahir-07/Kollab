import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Platform, ActivityIndicator, Keyboard } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LegendList } from '@legendapp/list/react-native';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { AnimatedButton } from '@/components/AnimatedButton';

import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { useAuth } from '@/context/AuthContext';
import { Message, Conversation } from '@/types/database.types';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, typography, spacing, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [otherUser, setOtherUser] = useState<{ id: string, full_name: string, avatar_url: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const listRef = useRef<any>(null);

  const { profile: currentUserProfile } = useAuth();

  // Track keyboard height for reliable bottom spacing on Android
  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => setKeyboardHeight(e.endCoordinates.height)
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardHeight(0)
    );
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);

  useEffect(() => {
    let channel: any;

    const initChat = async () => {
      try {
        const userId = currentUserProfile?.id;
        if (!userId) return;
        setCurrentUserId(userId);

        // Fetch Conversation Details
        const { data: convData, error: convError } = await supabase
          .from('conversations')
          .select(`
            *,
            participant_one:profiles!conversations_participant_one_id_fkey(id, full_name, avatar_url),
            participant_two:profiles!conversations_participant_two_id_fkey(id, full_name, avatar_url)
          `)
          .eq('id', id)
          .single();

        if (convError) throw convError;

        const p1 = Array.isArray(convData.participant_one) ? convData.participant_one[0] : convData.participant_one;
        const p2 = Array.isArray(convData.participant_two) ? convData.participant_two[0] : convData.participant_two;
        
        if (p1.id === userId) {
          setOtherUser(p2);
        } else {
          setOtherUser(p1);
        }

        // Fetch Messages (order ascending for chat UI)
        const { data: msgData, error: msgError } = await supabase
          .from('messages')
          .select('*')
          .eq('conversation_id', id)
          .order('created_at', { ascending: true });

        if (msgError) throw msgError;
        setMessages(msgData || []);

        // Mark unread messages as read
        const unreadIds = msgData?.filter(m => !m.is_read && m.sender_id !== userId).map(m => m.id) || [];
        if (unreadIds.length > 0) {
          await supabase.from('messages').update({ is_read: true }).in('id', unreadIds);
        }

        // Subscribe to real-time changes
        // Remove any stale channel with the same name first
        const channelName = `chat_${id}_${Date.now()}`;
        channel = supabase
          .channel(channelName)
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` },
            (payload) => {
              const newMsg = payload.new as Message;
              setMessages(prev => {
                // Prevent duplicate if we just sent it locally
                if (prev.find(m => m.id === newMsg.id)) return prev;
                return [...prev, newMsg];
              });
              
              // If we are receiving a message, mark it as read
              if (newMsg.sender_id !== userId) {
                supabase.from('messages').update({ is_read: true }).eq('id', newMsg.id).then();
              }
            }
          )
          .subscribe();

      } catch (error) {
        console.error('Error initializing chat:', error);
      } finally {
        setLoading(false);
      }
    };

    initChat();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [id]);

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || !currentUserId) return;

    setInputText('');

    // Optimistic UI could be added here, but for simplicity we let DB insert first
    try {
      const { error: msgError } = await supabase
        .from('messages')
        .insert({
          conversation_id: id,
          sender_id: currentUserId,
          content: text,
          is_read: false
        });

      if (msgError) throw msgError;

      // Update conversation last_message_at
      await supabase
        .from('conversations')
        .update({ last_message_at: new Date().toISOString() })
        .eq('id', id);
        
    } catch (error) {
      console.error('Error sending message:', error);
    }
  };

  const renderItem = ({ item }: { item: Message }) => {
    const isMe = item.sender_id === currentUserId;
    const timeDisplay = new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return (
      <View style={[styles.messageRow, { justifyContent: isMe ? 'flex-end' : 'flex-start' }]}>
        {!isMe && (
          <Image 
            source={{ uri: otherUser?.avatar_url || 'https://via.placeholder.com/150' }} 
            style={styles.avatarSmall} 
          />
        )}
        <View style={[
          styles.messageBubble, 
          { 
            backgroundColor: isMe ? colors.primary : colors.surface,
            borderColor: isMe ? colors.primary : colors.border,
            borderBottomRightRadius: isMe ? 4 : radii.md,
            borderBottomLeftRadius: isMe ? radii.md : 4,
          }
        ]}>
          <Text style={[typography.body, { color: isMe ? '#fff' : colors.text }]}>{item.content}</Text>
          <Text style={[typography.caption, { color: isMe ? 'rgba(255,255,255,0.7)' : colors.textSecondary, alignSelf: 'flex-end', marginTop: 4, fontSize: 10 }]}>
            {timeDisplay}
          </Text>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <Animated.View 
      entering={SlideInRight} 
      exiting={SlideOutRight} 
      style={{ flex: 1, backgroundColor: colors.background, paddingBottom: keyboardHeight > 0 ? (keyboardHeight + 40) : (insets.bottom || spacing.sm) }}
    >
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border, paddingTop: insets.top }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Image 
          source={{ uri: otherUser?.avatar_url || 'https://via.placeholder.com/150' }} 
          style={styles.headerAvatar} 
        />
        <Text style={[typography.h3, { color: colors.text, marginLeft: spacing.sm }]}>
          {otherUser?.full_name || 'Chat'}
        </Text>
      </View>

      {/* Messages List */}
      <View style={{ flex: 1 }}>
        <LegendList
          ref={listRef}
          data={messages}
          estimatedItemSize={70}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: spacing.md, paddingBottom: 24 }}
          onContentSizeChange={() => {
            if (messages.length > 0 && listRef.current) {
              listRef.current.scrollToEnd({ animated: true });
            }
          }}
        />
      </View>

      {/* Input Area */}
      <View style={[styles.inputArea, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: spacing.sm }]}>
        <TextInput
          style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border, borderRadius: radii.full }]}
          placeholder="Message..."
          placeholderTextColor={colors.textSecondary}
          value={inputText}
          onChangeText={setInputText}
          multiline
          maxLength={500}
        />
        <AnimatedButton 
          style={[styles.sendBtn, { backgroundColor: inputText.trim() ? colors.primary : colors.border, borderRadius: radii.full }]}
          onPress={handleSend}
          disabled={!inputText.trim()}
        >
          <Ionicons name="send" size={18} color="#fff" style={{ marginLeft: 2 }} />
        </AnimatedButton>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 3,
    zIndex: 10,
  },
  backBtn: {
    padding: 8,
    marginRight: 8,
    marginLeft: -8,
  },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  messageRow: {
    flexDirection: 'row',
    marginBottom: 16,
    alignItems: 'flex-end',
  },
  avatarSmall: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: 8,
  },
  messageBubble: {
    maxWidth: '75%',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 16,
  },
  inputArea: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    marginRight: 12,
  },
  sendBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 2, // Align with the bottom of the input
  }
});
