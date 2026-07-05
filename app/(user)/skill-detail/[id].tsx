import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { LegendList } from '@legendapp/list/react-native';

import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { SkillDetailProfile } from '@/types/database.types';
import { RatingStars } from '@/components/RatingStars';
import { ReportModal } from '@/components/ReportModal';
import { useAuth } from '@/context/AuthContext';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { AnimatedButton } from '@/components/AnimatedButton';
import { useCustomAlert } from '@/context/CustomAlertContext';

export default function SkillDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, typography, spacing, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [profile, setProfile] = useState<SkillDetailProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const { profile: currentUserProfile } = useAuth();
  const currentUserId = currentUserProfile?.id;
  const { showAlert } = useCustomAlert();

  // Rating State
  const [ratingModalVisible, setRatingModalVisible] = useState(false);
  const [ratingValue, setRatingValue] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');
  const [isSubmittingRating, setIsSubmittingRating] = useState(false);

  const fetchProfile = async () => {
    try {
      const { data, error } = await supabase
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
          profile_skills ( skill_name, endorsement_count ),
          ratings_reviews!ratings_reviews_reviewee_id_fkey (
            id,
            reviewer_id,
            reviewee_id,
            post_id,
            rating,
            feedback,
            created_at,
            updated_at,
            deleted_at,
            profiles!ratings_reviews_reviewer_id_fkey ( full_name, avatar_url )
          )
        `)
        .eq('id', id)
        .single();

      if (error) throw error;
      
      // Sort reviews by created_at descending
      if (data.ratings_reviews) {
        data.ratings_reviews.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      }
      
      setProfile(data as unknown as SkillDetailProfile);
    } catch (error) {
      console.error('Error fetching profile:', error);
      showAlert('Error', 'Failed to load profile details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) fetchProfile();
  }, [id]);

  const handleContact = async (type: 'call' | 'email' | 'whatsapp' | 'message') => {
    if (type === 'message') {
      try {
        const me = currentUserId;
        const them = profile?.id;
        
        if (!me || !them) return;
        if (me === them) {
          showAlert('Oops', 'You cannot message yourself!');
          return;
        }

        // Find existing conversation
        const { data: existing } = await supabase
          .from('conversations')
          .select('id')
          .or(`and(participant_one_id.eq.${me},participant_two_id.eq.${them}),and(participant_one_id.eq.${them},participant_two_id.eq.${me})`)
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
            participant_two_id: them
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
      return;
    }

    if (type === 'email' && profile?.email) {
      Linking.openURL(`mailto:${profile.email}`);
      return;
    }

    if (!profile?.contact_number) {
      showAlert('Not Available', 'This user has not provided a contact number.');
      return;
    }

    if (type === 'call') {
      Linking.openURL(`tel:${profile.contact_number}`);
    } else if (type === 'whatsapp') {
      let formattedNumber = profile.contact_number.replace(/\D/g, '');
      if (formattedNumber.startsWith('0')) {
        formattedNumber = '92' + formattedNumber.substring(1);
      }
      Linking.openURL(`https://wa.me/${formattedNumber}`);
    }
  };

  const handleSubmitRating = async () => {
    if (!currentUserId || !profile) return;
    setIsSubmittingRating(true);
    try {
      const { error } = await supabase
        .from('ratings_reviews')
        .insert({
          reviewer_id: currentUserId,
          reviewee_id: profile.id,
          rating: ratingValue,
          feedback: feedbackText
        });
      if (error) throw error;
      
      showAlert('Success', 'Your review has been posted!');
      setRatingModalVisible(false);
      setFeedbackText('');
      setRatingValue(5);
      fetchProfile(); // Refresh to see updated rating
    } catch (error: any) {
      showAlert('Error', error.message || 'Failed to submit rating.');
    } finally {
      setIsSubmittingRating(false);
    }
  };



  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={[typography.body, { color: colors.textSecondary }]}>Profile not found.</Text>
        <TouchableOpacity style={{ marginTop: spacing.md }} onPress={() => router.back()}>
          <Text style={{ color: colors.primary }}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isNotMe = currentUserId && currentUserId !== profile.id;

  return (
    <Animated.View entering={SlideInRight} exiting={SlideOutRight} style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header Bar */}
      <View style={{ paddingTop: insets.top, paddingHorizontal: spacing.md, paddingBottom: spacing.sm, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceElevated }}>
        <TouchableOpacity onPress={() => router.back()} style={{ padding: spacing.sm, marginLeft: -spacing.sm }}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[typography.h3, { color: colors.text, marginLeft: spacing.sm }]}>Profile Details</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: insets.bottom + spacing.xxl }}>
        
        {/* Main Info Card */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }]}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            {profile.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={[styles.avatar, { borderRadius: radii.full, backgroundColor: colors.border }]} />
            ) : (
              <View style={[styles.avatarFallback, { backgroundColor: colors.primarySoft, borderRadius: radii.full }]}>
                <Text style={[typography.h1, { color: colors.primary }]}>
                  {profile.full_name?.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}

            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={[typography.h2, { color: colors.text }]} numberOfLines={2}>
                {profile.full_name}
              </Text>
              <Text style={[typography.body, { color: colors.textSecondary, marginTop: 4 }]}>
                {profile.skill_categories?.name || 'Uncategorized'}
              </Text>
              
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm }}>
                <RatingStars rating={profile.rating_avg} size={16} />
                <Text style={[typography.caption, { color: colors.textSecondary, marginLeft: spacing.xs }]}>
                  ({profile.rating_count} reviews)
                </Text>
              </View>

              {profile.availability_status && (
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm }}>
                  <View style={[styles.availabilityDot, { backgroundColor: colors.success }]} />
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>
                    {profile.availability_status}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {profile.bio && (
            <Text style={[typography.body, { color: colors.text, marginTop: spacing.lg, lineHeight: 24 }]}>
              {profile.bio}
            </Text>
          )}

          {/* New Actions for non-self profiles */}
          {isNotMe && (
            <View style={{ flexDirection: 'row', marginTop: spacing.lg, gap: spacing.sm }}>
              <TouchableOpacity 
                style={[styles.outlineBtn, { borderColor: colors.primary, borderRadius: radii.md, flex: 1 }]}
                onPress={() => setRatingModalVisible(true)}
              >
                <Ionicons name="star-outline" size={16} color={colors.primary} />
                <Text style={[typography.bodySmall, { color: colors.primary, marginLeft: 6, fontWeight: 'bold' }]}>Rate & Review</Text>
              </TouchableOpacity>
            </View>
          )}

        </View>

        {/* Contact Actions */}
        <View style={[styles.actionsRow, { marginTop: spacing.lg }]}>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md }]} onPress={() => handleContact('call')}>
            <Ionicons name="call" size={20} color={colors.primary} />
            <Text style={[typography.caption, { color: colors.text, marginTop: 4 }]}>Call</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md }]} onPress={() => handleContact('whatsapp')}>
            <Ionicons name="logo-whatsapp" size={20} color="#25D366" />
            <Text style={[typography.caption, { color: colors.text, marginTop: 4 }]}>WhatsApp</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md }]} onPress={() => handleContact('email')}>
            <Ionicons name="mail" size={20} color={colors.secondary} />
            <Text style={[typography.caption, { color: colors.text, marginTop: 4 }]}>Email</Text>
          </TouchableOpacity>
          <AnimatedButton style={[styles.actionBtn, { backgroundColor: colors.primary, borderRadius: radii.md, borderWidth: 0 }]} onPress={() => handleContact('message')}>
            <Ionicons name="chatbubbles" size={20} color="#fff" />
            <Text style={[typography.caption, { color: '#fff', marginTop: 4, fontWeight: '600' }]}>Message</Text>
          </AnimatedButton>
        </View>



        {/* Reviews Section */}
        <View style={{ marginTop: spacing.xl }}>
          <Text style={[typography.h3, { color: colors.text, marginBottom: spacing.md }]}>Recent Reviews</Text>
          
          {!profile.ratings_reviews || profile.ratings_reviews.length === 0 ? (
            <Text style={[typography.body, { color: colors.textSecondary, fontStyle: 'italic' }]}>
              No reviews yet.
            </Text>
          ) : (
            <LegendList
              data={profile.ratings_reviews}
              estimatedItemSize={100}
              recycleItems={false}
              scrollEnabled={false} // Since we are inside a ScrollView, we disable scrolling for the list itself
              renderItem={({ item }: { item: any }) => (
                <View style={[styles.reviewCard, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md }]}>
                  <View style={styles.reviewHeader}>
                    {item.profiles?.avatar_url ? (
                      <Image source={{ uri: item.profiles.avatar_url }} style={[styles.reviewAvatar, { borderRadius: radii.full }]} />
                    ) : (
                      <View style={[styles.reviewAvatarFallback, { backgroundColor: colors.border, borderRadius: radii.full }]}>
                        <Ionicons name="person" size={16} color={colors.textSecondary} />
                      </View>
                    )}
                    <View style={{ flex: 1, marginLeft: spacing.sm }}>
                      <Text style={[typography.bodySmall, { color: colors.text, fontWeight: '600' }]}>
                        {item.profiles?.full_name || 'Anonymous'}
                      </Text>
                      <RatingStars rating={item.rating} size={12} />
                    </View>
                  </View>
                  {item.feedback && (
                    <Text style={[typography.body, { color: colors.text, marginTop: spacing.sm }]}>
                      {item.feedback}
                    </Text>
                  )}
                </View>
              )}
            />
          )}
        </View>

        {/* Report Action */}
        {isNotMe && (
          <TouchableOpacity style={{ marginTop: spacing.xxl, alignSelf: 'center' }} onPress={() => setReportModalVisible(true)}>
            <Text style={[typography.bodySmall, { color: colors.error, textDecorationLine: 'underline' }]}>
              Report this profile
            </Text>
          </TouchableOpacity>
        )}

      </ScrollView>

      {/* --- MODALS --- */}
      
      {/* Report Modal */}
      <ReportModal
        visible={reportModalVisible}
        onClose={() => setReportModalVisible(false)}
        reportedProfileId={profile.id}
      />

      {/* Rating Modal */}
      <Modal visible={ratingModalVisible} transparent animationType="slide" onRequestClose={() => setRatingModalVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surfaceElevated, borderRadius: radii.lg }]}>
            <Text style={[typography.h2, { color: colors.text, marginBottom: spacing.md }]}>Rate Profile</Text>
            
            <View style={{ flexDirection: 'row', justifyContent: 'center', marginBottom: spacing.lg, gap: spacing.sm }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setRatingValue(star)}>
                  <Ionicons name={star <= ratingValue ? 'star' : 'star-outline'} size={32} color="#F59E0B" />
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
              placeholder="Leave some feedback..."
              placeholderTextColor={colors.textSecondary}
              multiline
              numberOfLines={4}
              value={feedbackText}
              onChangeText={setFeedbackText}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: colors.border, borderRadius: radii.md }]} onPress={() => setRatingModalVisible(false)}>
                <Text style={[typography.body, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <AnimatedButton 
                style={[styles.modalBtn, { backgroundColor: colors.primary, borderRadius: radii.md }]} 
                onPress={handleSubmitRating}
                disabled={isSubmittingRating}
              >
                {isSubmittingRating ? <ActivityIndicator color="#fff" /> : <Text style={[typography.body, { color: '#fff', fontWeight: 'bold' }]}>Submit</Text>}
              </AnimatedButton>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>



    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 20,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  avatar: {
    width: 80,
    height: 80,
  },
  avatarFallback: {
    width: 80,
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
  },
  availabilityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    height: 64,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderWidth: 1,
  },
  reviewCard: {
    padding: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reviewAvatar: {
    width: 32,
    height: 32,
  },
  reviewAvatarFallback: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 10,
  },
  input: {
    borderWidth: 1,
    minHeight: 100,
    padding: 12,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
  }
});
