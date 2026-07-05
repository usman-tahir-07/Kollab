import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { DiscoveryProfile } from '../types/database.types';
import { useTheme } from '../hooks/useTheme';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';

interface UserCardProps {
  profile: DiscoveryProfile;
  onPressProfile: (id: string) => void;
  onPressContact: (id: string) => void;
}

export const UserCard = ({ profile, onPressProfile, onPressContact }: UserCardProps) => {
  const { colors, typography, spacing, radii } = useTheme();

  // Pick top 3 skills
  const topSkills = profile.profile_skills?.slice(0, 3) || [];
  
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.lg,
          padding: spacing.md,
          marginBottom: spacing.md,
        },
      ]}
    >
      <View style={styles.header}>
        {profile.avatar_url ? (
          <Image 
            source={{ uri: profile.avatar_url }} 
            style={[styles.avatar, { borderRadius: radii.full, backgroundColor: colors.border }]} 
            contentFit="cover"
            transition={200}
          />
        ) : (
          <View style={[styles.avatarFallback, { backgroundColor: colors.primarySoft, borderRadius: radii.full }]}>
            <Text style={[typography.h3, { color: colors.primary }]}>
              {profile.full_name?.charAt(0).toUpperCase() || '?'}
            </Text>
          </View>
        )}
        
        <View style={styles.headerText}>
          <Text style={[typography.h3, { color: colors.text }]} numberOfLines={1}>
            {profile.full_name}
          </Text>
          <Text style={[typography.bodySmall, { color: colors.textSecondary }]} numberOfLines={1}>
            {profile.skill_categories?.name || 'Uncategorized'}
          </Text>
        </View>

        <View style={styles.ratingBadge}>
          <Ionicons name="star" size={14} color="#F59E0B" />
          <Text style={[typography.caption, { color: colors.text, marginLeft: 4, fontWeight: '600' }]}>
            {profile.rating_avg > 0 ? profile.rating_avg.toFixed(1) : 'New'}
          </Text>
        </View>
      </View>
      
      {/* Availability */}
      {profile.availability_status && (
        <View style={{ marginBottom: spacing.sm, flexDirection: 'row', alignItems: 'center' }}>
           <View style={[styles.availabilityDot, { backgroundColor: colors.success }]} />
           <Text style={[typography.caption, { color: colors.textSecondary }]}>
             {profile.availability_status}
           </Text>
        </View>
      )}

      {/* Skills */}
      {topSkills.length > 0 && (
        <View style={[styles.skillsRow, { marginBottom: spacing.md }]}>
          {topSkills.map((skill, index) => (
            <View 
              key={index} 
              style={[
                styles.skillChip, 
                { backgroundColor: colors.primarySoft, borderRadius: radii.full }
              ]}
            >
              <Text style={[typography.caption, { color: colors.primary, fontWeight: '500' }]}>
                {skill.skill_name}
              </Text>
            </View>
          ))}
          {profile.profile_skills && profile.profile_skills.length > 3 && (
            <Text style={[typography.caption, { color: colors.textSecondary, alignSelf: 'center' }]}>
              +{profile.profile_skills.length - 3}
            </Text>
          )}
        </View>
      )}

      {/* Actions */}
      <View style={styles.footer}>
        <TouchableOpacity 
          style={[styles.buttonOutline, { borderColor: colors.primary, borderRadius: radii.md }]}
          onPress={() => onPressProfile(profile.id)}
        >
          <Text style={[typography.bodySmall, { color: colors.primary, fontWeight: '600' }]}>View Profile</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.buttonPrimary, { backgroundColor: colors.primary, borderRadius: radii.md }]}
          onPress={() => onPressContact(profile.id)}
        >
          <Text style={[typography.bodySmall, { color: '#fff', fontWeight: '600' }]}>Contact</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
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
  headerText: {
    flex: 1,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
  },
  availabilityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  skillsRow: {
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
    gap: 12,
  },
  buttonOutline: {
    flex: 1,
    height: 36,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonPrimary: {
    flex: 1,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
