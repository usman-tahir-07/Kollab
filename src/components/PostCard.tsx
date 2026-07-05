import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';

import { useTheme } from '../hooks/useTheme';
import { FeedPost } from '../types/database.types';

interface PostCardProps {
  post: FeedPost;
}

export const PostCard = ({ post }: PostCardProps) => {
  const { colors, typography, spacing, radii } = useTheme();
  const router = useRouter();

  const isBoosted = post.is_boosted && post.boosted_until && new Date(post.boosted_until) > new Date();
  
  // The count is returned as an array of objects when joining in Supabase
  const applicantCount = post.post_applications && post.post_applications.length > 0 
    ? post.post_applications[0].count 
    : 0;

  const formatDate = (isoString: string) => {
    return new Date(isoString).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  const getStatusColor = () => {
    switch (post.status) {
      case 'OPEN': return { text: colors.success, bg: colors.success + '20' };
      case 'IN_PROGRESS': return { text: colors.secondary, bg: colors.secondary + '20' };
      case 'CLOSED': return { text: colors.textSecondary, bg: colors.textSecondary + '20' };
      default: return { text: colors.textSecondary, bg: colors.surface };
    }
  };
  const statusColors = getStatusColor();

  return (
    <TouchableOpacity 
      style={[
        styles.card, 
        { backgroundColor: colors.surface, borderRadius: radii.lg },
        isBoosted ? { borderColor: colors.primary, borderWidth: 1 } : { borderWidth: 0 }
      ]}
      activeOpacity={0.7}
      onPress={() => router.push(`/post-detail/${post.id}` as any)}
    >
      {/* Boosted Badge */}
      {isBoosted && (
        <View style={[styles.boostedBadge, { backgroundColor: colors.primary }]}>
          <Ionicons name="flash" size={12} color="#fff" />
          <Text style={[typography.caption, { color: '#fff', fontWeight: 'bold', marginLeft: 4 }]}>BOOSTED</Text>
        </View>
      )}

      {/* Header: Author Info */}
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
          {post.profiles?.avatar_url ? (
            <Image source={{ uri: post.profiles.avatar_url }} style={[styles.avatar, { borderRadius: radii.full, backgroundColor: colors.border }]} />
          ) : (
            <View style={[styles.avatar, { borderRadius: radii.full, backgroundColor: colors.primarySoft, justifyContent: 'center', alignItems: 'center' }]}>
              <Text style={[typography.body, { color: colors.primary }]}>
                {post.profiles?.full_name?.charAt(0).toUpperCase() || '?'}
              </Text>
            </View>
          )}
          <View style={{ marginLeft: spacing.sm, flex: 1 }}>
            <Text style={[typography.bodySmall, { color: colors.text, fontWeight: '600' }]} numberOfLines={1}>
              {post.profiles?.full_name || 'Anonymous User'}
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]} numberOfLines={1}>
              {post.skill_categories?.name || 'Uncategorized'}
            </Text>
          </View>
        </View>

        <View style={[styles.statusBadge, { backgroundColor: statusColors.bg }]}>
          <Text style={[typography.caption, { color: statusColors.text, fontWeight: 'bold' }]}>
            {post.status.replace('_', ' ')}
          </Text>
        </View>
      </View>

      {/* Body: Title & Desc */}
      <View style={{ marginTop: spacing.md }}>
        <Text style={[typography.h3, { color: colors.text }]} numberOfLines={2}>
          {post.title}
        </Text>
        <Text style={[typography.body, { color: colors.textSecondary, marginTop: spacing.xs }]} numberOfLines={3}>
          {post.description}
        </Text>
      </View>

      {/* Skills */}
      {post.required_skills && post.required_skills.length > 0 && (
        <View style={[styles.skillsContainer, { marginTop: spacing.md }]}>
          {post.required_skills.slice(0, 3).map((skill, idx) => (
            <View key={idx} style={[styles.skillChip, { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: radii.full }]}>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>{skill}</Text>
            </View>
          ))}
          {post.required_skills.length > 3 && (
            <Text style={[typography.caption, { color: colors.textSecondary, alignSelf: 'center', marginLeft: 4 }]}>
              +{post.required_skills.length - 3} more
            </Text>
          )}
        </View>
      )}

      {/* Footer Details */}
      <View style={[styles.footer, { marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border }]}>
        <View style={styles.footerItem}>
          <Ionicons name="people" size={16} color={colors.textSecondary} />
          <Text style={[typography.caption, { color: colors.textSecondary, marginLeft: 4 }]}>
            Size: {post.team_size}
          </Text>
        </View>
        
        <View style={styles.footerItem}>
          <Ionicons name="calendar" size={16} color={colors.textSecondary} />
          <Text style={[typography.caption, { color: colors.textSecondary, marginLeft: 4 }]}>
            Due {formatDate(post.deadline)}
          </Text>
        </View>

        <View style={styles.footerItem}>
          <Ionicons name="document-text" size={16} color={colors.primary} />
          <Text style={[typography.caption, { color: colors.primary, fontWeight: '600', marginLeft: 4 }]}>
            {applicantCount} applied
          </Text>
        </View>
      </View>
      
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    position: 'relative',
    overflow: 'hidden',
  },
  boostedBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderBottomLeftRadius: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatar: {
    width: 36,
    height: 36,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  skillChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
  }
});
