import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Alert, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { FlashList } from '@shopify/flash-list';

import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { PostDetailData, PostApplication } from '@/types/database.types';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { AnimatedButton } from '@/components/AnimatedButton';
import { useAuth } from '@/context/AuthContext';
import { useCustomAlert } from '@/context/CustomAlertContext';

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, typography, spacing, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [post, setPost] = useState<PostDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const { profile } = useAuth();
  const currentUserId = profile?.id;
  const { showAlert } = useCustomAlert();
  const [applyMessage, setApplyMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      const { data, error } = await supabase
        .from('collaboration_posts')
        .select(`
          *,
          profiles:author_id ( full_name, avatar_url ),
          skill_categories ( name ),
          post_applications (
            id, post_id, applicant_id, message, status, created_at,
            profiles:applicant_id ( full_name, avatar_url, bio, rating_avg )
          )
        `)
        .eq('id', id)
        .single();

      if (error) throw error;
      setPost(data as unknown as PostDetailData);
    } catch (error: any) {
      console.error(error);
      showAlert('Error', 'Failed to load post details.');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async () => {
    if (!currentUserId) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('post_applications')
        .insert({
          post_id: post!.id,
          applicant_id: currentUserId,
          message: applyMessage,
          status: 'PENDING'
        });

      if (error) throw error;
      
      showAlert('Success', 'Application submitted!');
      fetchData(); // Refresh to show status
    } catch (error: any) {
      showAlert('Error', error.message || 'Failed to apply.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateStatus = async (applicationId: string, newStatus: 'ACCEPTED' | 'REJECTED') => {
    try {
      const { error } = await supabase
        .from('post_applications')
        .update({ status: newStatus })
        .eq('id', applicationId);

      if (error) throw error;
      fetchData(); // Refresh UI
    } catch (error: any) {
      showAlert('Error', error.message || 'Failed to update status.');
    }
  };

  if (loading || !post) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const isAuthor = currentUserId === post.author_id;
  const myApplication = !isAuthor ? post.post_applications?.find(app => app.applicant_id === currentUserId) : null;
  const formatDate = (iso: string) => new Date(iso).toLocaleDateString();

  return (
    <Animated.View entering={SlideInRight} exiting={SlideOutRight} style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView 
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }} keyboardShouldPersistTaps="handled">
        
        {/* Header Image / Pattern Area */}
        <View style={[styles.headerBanner, { backgroundColor: colors.primarySoft, paddingTop: insets.top + spacing.sm }]}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={colors.primary} />
          </TouchableOpacity>
          <Text style={[typography.h2, { color: colors.primary, marginTop: spacing.md }]} numberOfLines={2}>
            {post.title}
          </Text>
          <View style={[styles.badge, { backgroundColor: colors.primary + '20', marginTop: spacing.sm }]}>
            <Text style={[typography.caption, { color: colors.primary, fontWeight: 'bold' }]}>
              {post.skill_categories?.name}
            </Text>
          </View>
        </View>

        <View style={{ padding: spacing.md }}>
          {/* Author Info */}
          <View style={[styles.authorCard, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md }]}>
            <Image 
              source={{ uri: post.profiles?.avatar_url || 'https://via.placeholder.com/150' }} 
              style={[styles.avatar, { borderRadius: radii.full, backgroundColor: colors.border }]} 
            />
            <View style={{ marginLeft: spacing.sm, flex: 1 }}>
              <Text style={[typography.body, { color: colors.text, fontWeight: 'bold' }]}>
                {post.profiles?.full_name}
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>Posted {formatDate(post.created_at)}</Text>
            </View>
          </View>

          {/* Description */}
          <Text style={[typography.h3, { color: colors.text, marginTop: spacing.lg }]}>Description</Text>
          <Text style={[typography.body, { color: colors.textSecondary, marginTop: spacing.xs, lineHeight: 22 }]}>
            {post.description}
          </Text>

          {/* Details Row */}
          <View style={[styles.detailsRow, { marginTop: spacing.md }]}>
            <View style={[styles.detailBox, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.sm }]}>
              <Ionicons name="people" size={20} color={colors.primary} />
              <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>Team Size</Text>
              <Text style={[typography.body, { color: colors.text, fontWeight: 'bold' }]}>{post.team_size}</Text>
            </View>
            <View style={[styles.detailBox, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.sm }]}>
              <Ionicons name="calendar" size={20} color={colors.primary} />
              <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>Deadline</Text>
              <Text style={[typography.body, { color: colors.text, fontWeight: 'bold' }]}>{formatDate(post.deadline)}</Text>
            </View>
          </View>

          {/* Skills */}
          {post.required_skills && post.required_skills.length > 0 && (
            <View style={{ marginTop: spacing.lg }}>
              <Text style={[typography.h3, { color: colors.text, marginBottom: spacing.sm }]}>Required Skills</Text>
              <View style={styles.skillsContainer}>
                {post.required_skills.map((skill, idx) => (
                  <View key={idx} style={[styles.skillChip, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.full }]}>
                    <Text style={[typography.caption, { color: colors.textSecondary }]}>{skill}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: spacing.xl }]} />

          {/* CONDITIONAL SECTIONS */}

          {/* --- AUTHOR MODE --- */}
          {isAuthor && (
            <View>
              {/* Boost Section */}
              <View style={[styles.boostCard, { backgroundColor: colors.surfaceElevated, borderColor: colors.primary, borderRadius: radii.md }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm }}>
                  <Ionicons name="rocket" size={24} color={colors.primary} />
                  <Text style={[typography.h3, { color: colors.text, marginLeft: spacing.sm }]}>Boost Your Post</Text>
                </View>
                <Text style={[typography.bodySmall, { color: colors.textSecondary, marginBottom: spacing.md }]}>
                  Reach more collaborators by bumping your post to the top of the discovery feed.
                </Text>
                
                <TouchableOpacity 
                  style={[styles.boostBtn, { backgroundColor: colors.primary }]}
                  onPress={() => router.push(`/(user)/boost-checkout?postId=${post.id}`)}
                >
                  <Text style={[typography.body, { color: '#fff', fontWeight: 'bold' }]}>Boost Post</Text>
                </TouchableOpacity>
              </View>

              <Text style={[typography.h2, { color: colors.text, marginBottom: spacing.md, marginTop: spacing.xl }]}>
                Applicants ({post.post_applications?.length || 0})
              </Text>

              {(!post.post_applications || post.post_applications.length === 0) ? (
                <Text style={[typography.body, { color: colors.textSecondary }]}>No one has applied yet.</Text>
              ) : (
                <View style={{ minHeight: 200 }}>
                  <FlashList
                    data={post.post_applications}
                    // @ts-ignore
                    estimatedItemSize={120}
                    scrollEnabled={false}
                    renderItem={({ item: app }) => (
                      <View style={[styles.appCard, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md }]}>
                        <View style={styles.appHeader}>
                          <Image source={{ uri: app.profiles?.avatar_url || 'https://via.placeholder.com/150' }} style={[styles.appAvatar, { borderRadius: radii.full }]} />
                          <View style={{ marginLeft: spacing.sm, flex: 1 }}>
                            <Text style={[typography.body, { color: colors.text, fontWeight: 'bold' }]}>{app.profiles?.full_name}</Text>
                            <Text style={[typography.caption, { color: colors.textSecondary }]}>⭐ {app.profiles?.rating_avg?.toFixed(1) || 'No ratings'}</Text>
                          </View>
                          <View style={[styles.statusBadge, { backgroundColor: app.status === 'PENDING' ? colors.border : app.status === 'ACCEPTED' ? colors.success + '30' : colors.error + '30' }]}>
                            <Text style={[typography.caption, { fontWeight: 'bold', color: app.status === 'ACCEPTED' ? colors.success : app.status === 'REJECTED' ? colors.error : colors.textSecondary }]}>
                              {app.status}
                            </Text>
                          </View>
                        </View>
                        {app.message && (
                          <Text style={[typography.bodySmall, { color: colors.textSecondary, marginTop: spacing.sm }]}>
                            "{app.message}"
                          </Text>
                        )}
                        {app.status === 'PENDING' && (
                          <View style={styles.actionRow}>
                            <TouchableOpacity 
                              style={[styles.actionBtn, { borderColor: colors.error, borderWidth: 1, borderRadius: radii.sm }]}
                              onPress={() => handleUpdateStatus(app.id, 'REJECTED')}
                            >
                              <Text style={[typography.bodySmall, { color: colors.error, fontWeight: 'bold' }]}>Reject</Text>
                            </TouchableOpacity>
                            <TouchableOpacity 
                              style={[styles.actionBtn, { backgroundColor: colors.success, borderRadius: radii.sm }]}
                              onPress={() => handleUpdateStatus(app.id, 'ACCEPTED')}
                            >
                              <Text style={[typography.bodySmall, { color: '#fff', fontWeight: 'bold' }]}>Accept</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    )}
                  />
                </View>
              )}
            </View>
          )}

          {/* --- APPLICANT MODE --- */}
          {!isAuthor && (
            <View>
              <Text style={[typography.h2, { color: colors.text, marginBottom: spacing.md }]}>Application</Text>
              
              {myApplication ? (
                <View style={[styles.statusBox, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md }]}>
                  <Ionicons name="checkmark-circle" size={32} color={colors.primary} />
                  <Text style={[typography.h3, { color: colors.text, marginTop: spacing.sm }]}>You have applied</Text>
                  <Text style={[typography.body, { color: colors.textSecondary, marginTop: spacing.xs }]}>
                    Status: <Text style={{ fontWeight: 'bold', color: myApplication.status === 'ACCEPTED' ? colors.success : colors.text }}>{myApplication.status}</Text>
                  </Text>
                </View>
              ) : (
                <View>
                  <Text style={[typography.bodySmall, { color: colors.textSecondary, marginBottom: spacing.xs }]}>
                    Message to Author (Optional)
                  </Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text, borderRadius: radii.md }]}
                    placeholder="Why are you a good fit?"
                    placeholderTextColor={colors.textSecondary}
                    multiline
                    numberOfLines={4}
                    value={applyMessage}
                    onChangeText={setApplyMessage}
                  />
                  <AnimatedButton 
                    style={[styles.submitBtn, { backgroundColor: colors.primary, borderRadius: radii.md }]}
                    onPress={handleApply}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={[typography.body, { color: '#fff', fontWeight: 'bold' }]}>Apply Now</Text>}
                  </AnimatedButton>
                </View>
              )}
            </View>
          )}

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerBanner: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    marginBottom: 8,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  authorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    marginTop: -40, // overlap the banner slightly
  },
  avatar: {
    width: 48,
    height: 48,
  },
  detailsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  detailBox: {
    flex: 1,
    padding: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  skillChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
  },
  divider: {
    height: 1,
    width: '100%',
  },
  input: {
    borderWidth: 1,
    padding: 12,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  submitBtn: {
    padding: 16,
    alignItems: 'center',
    marginTop: 16,
  },
  appCard: {
    padding: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  appHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  appAvatar: {
    width: 40,
    height: 40,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  actionBtn: {
    flex: 1,
    padding: 12,
    alignItems: 'center',
  },
  statusBox: {
    padding: 24,
    borderWidth: 1,
    alignItems: 'center',
  },
  boostCard: {
    padding: 16,
    borderWidth: 1,
  },
  boostBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  }
});
