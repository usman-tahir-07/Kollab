import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, Switch, Image } from 'react-native';
import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { useAuth } from '@/context/AuthContext';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import axios from 'axios';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import * as Location from 'expo-location';
import { decode } from 'base64-arraybuffer';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Skeleton } from '@/components/Skeleton';
import { useCustomAlert } from '@/context/CustomAlertContext';

interface ProfileData {
  id: string;
  full_name: string;
  bio: string | null;
  contact_number: string | null;
  avatar_url: string | null;
  availability_status: 'AVAILABLE' | 'BUSY' | 'DO_NOT_DISTURB';
  skill_category_id: string | null;
  skill_categories?: { name: string };
  share_location?: boolean;
}

export default function ProfileScreen() {
  const { colors, spacing, radii, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session, profile: authProfile, signOut } = useAuth();
  const { showAlert } = useCustomAlert();
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [categories, setCategories] = useState<{ id: string, name: string }[]>([]);
  // Stats
  const [endorsementCount, setEndorsementCount] = useState(0);
  const [projectsCount, setProjectsCount] = useState(0);
  
  // Edit form state
  const [editBio, setEditBio] = useState('');
  const [editContact, setEditContact] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [shareLocation, setShareLocation] = useState(false);

  // Upload Progress
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Derive avatar URL
  const [avatarTimestamp, setAvatarTimestamp] = useState(Date.now()); // cache buster
  const avatarUrl = profile?.avatar_url || (session?.user.id ? `${process.env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${session.user.id}/avatar.jpg?t=${avatarTimestamp}` : null);

  useEffect(() => {
    if (session?.user.id) {
      loadProfileData();
    }
  }, [session]);

  const loadProfileData = async () => {
    if (!session?.user.id) return;
    setLoading(true);

    try {
      // 1. Fetch Profile + Category
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*, skill_categories(name)')
        .eq('user_id', session.user.id)
        .single();
      
      if (profileData) {
        setProfile(profileData);
        setEditBio(profileData.bio || '');
        setEditContact(profileData.contact_number || '');
        setEditCategoryId(profileData.skill_category_id || '');
        setIsAvailable(profileData.availability_status === 'AVAILABLE');
        setShareLocation(!!profileData.share_location);
      }

      // 2. Fetch categories for edit mode
      const { data: catData } = await supabase.from('skill_categories').select('id, name').order('name');
      if (catData) setCategories(catData);

      // 3. Fetch stats
      const { count: eCount } = await supabase.from('endorsements').select('*', { count: 'exact', head: true }).eq('endorsed_user_id', session.user.id);
      setEndorsementCount(eCount || 0);

      const { count: pCount } = await supabase.from('collaboration_posts').select('*', { count: 'exact', head: true }).eq('author_id', session.user.id).eq('status', 'COMPLETED');
      setProjectsCount(pCount || 0);

    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!session?.user.id) return;
    setSaving(true);

    const updates: any = {
      bio: editBio,
      contact_number: editContact,
      skill_category_id: editCategoryId,
      availability_status: isAvailable ? 'AVAILABLE' : 'BUSY',
      share_location: shareLocation,
      updated_at: new Date().toISOString(),
      updated_by: session.user.id
    };

    if (shareLocation) {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          updates.location_lat = loc.coords.latitude;
          updates.location_lng = loc.coords.longitude;
        } else {
          showAlert('Permission Denied', 'We need location permission to share your approximate location.');
          setShareLocation(false);
          setSaving(false);
          return;
        }
      } catch (err) {
        console.warn('Location fetch failed during profile save', err);
      }
    } else {
      updates.location_lat = null;
      updates.location_lng = null;
    }

    const { error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('user_id', session.user.id);

    setSaving(false);

    if (error) {
      showAlert('Error', 'Failed to update profile: ' + error.message);
    } else {
      setIsEditing(false);
      loadProfileData(); // refresh
    }
  };

  const handleAvatarUpload = async () => {
    if (!session?.user.id) return;

    // 1. Request Permission & Pick Image
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      showAlert('Permission needed', 'Camera roll permissions are required to change your avatar.');
      return;
    }

    const pickerResult = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (pickerResult.canceled || !pickerResult.assets[0]) return;
    const uri = pickerResult.assets[0].uri;

    setIsUploadingAvatar(true);
    setUploadProgress(0);

    try {
      const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
      const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
      const filePath = `${session.user.id}/avatar.jpg`;
      const url = `${supabaseUrl}/storage/v1/object/avatars/${filePath}`;

      const uploadTask = FileSystem.createUploadTask(
        url,
        uri,
        {
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'apikey': anonKey!,
            'x-upsert': 'true',
            'Content-Type': 'image/jpeg'
          },
          httpMethod: 'POST',
          uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
        },
        (progressEvent) => {
          if (progressEvent.totalBytesExpectedToSend) {
            const percentCompleted = Math.round((progressEvent.totalBytesSent * 100) / progressEvent.totalBytesExpectedToSend);
            setUploadProgress(percentCompleted);
          }
        }
      );

      const response = await uploadTask.uploadAsync();
      
      if (response && response.status >= 400) {
        throw new Error('Upload failed with status ' + response.status);
      }

      // Update database with public URL
      const { data: publicUrlData } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const publicUrl = `${publicUrlData.publicUrl}?v=${Date.now()}`;
      
      const { error: updateError } = await supabase.from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('user_id', session.user.id);

      if (updateError) throw updateError;

      // Update cache buster to force Image component to reload the new avatar
      setAvatarTimestamp(Date.now());
      loadProfileData(); // Refresh profile state to get the new avatar_url
      showAlert('Success', 'Avatar updated successfully.');
    } catch (e: any) {
      console.error(e);
      showAlert('Upload Error', e.message || 'Failed to upload avatar.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };


  const handleDeleteAccount = () => {
    showAlert(
      'Delete Account',
      'Are you absolutely sure? This will permanently delete your account and all associated data.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            if (!session?.user.id) return;
            // Hard delete via RPC
            await supabase.rpc('delete_user');
            
            // Sign out
            signOut();
          }
        }
      ]
    );
  };

  if (loading && !profile) {
    return (
      <Animated.View entering={FadeIn} style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={{ paddingTop: insets.top, paddingHorizontal: spacing.md, paddingBottom: spacing.sm, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={[typography.h1, { color: colors.text }]}>Profile</Text>
        </View>
        <View style={{ padding: spacing.lg }}>
          <Skeleton height={200} borderRadius={radii.lg} style={{ marginBottom: spacing.xl }} />
          <Skeleton height={24} width={120} style={{ marginBottom: spacing.md }} />
          <Skeleton height={150} borderRadius={radii.lg} />
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeIn} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingTop: insets.top, paddingHorizontal: spacing.md, paddingBottom: spacing.sm, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={[typography.h1, { color: colors.text }]}>Profile</Text>
        <TouchableOpacity onPress={() => router.push('/settings')}>
          <Ionicons name="settings-outline" size={28} color={colors.text} />
        </TouchableOpacity>
      </View>
      <ScrollView 
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.xl }}
      >
        {/* Header Card */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderRadius: radii.lg, borderColor: colors.border }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={handleAvatarUpload} disabled={isUploadingAvatar}>
            <View style={[styles.avatarContainer, { borderColor: colors.primary }]}>
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatarPlaceholder, { backgroundColor: colors.surfaceElevated }]}>
                  <Text style={[typography.h2, { color: colors.textSecondary }]}>
                    {profile?.full_name?.charAt(0) || '?'}
                  </Text>
                </View>
              )}
              {isUploadingAvatar && (
                <View style={[StyleSheet.absoluteFill, styles.uploadOverlay]}>
                  <Text style={{ color: '#fff', fontWeight: 'bold' }}>{uploadProgress}%</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
          
          <View style={styles.headerInfo}>
            <Text style={[typography.h2, { color: colors.text }]}>{profile?.full_name}</Text>
            <Text style={[typography.bodySmall, { color: colors.primary }]}>
              {profile?.skill_categories?.name || 'No Category Selected'}
            </Text>
            <View style={[styles.badge, { backgroundColor: isAvailable ? colors.success + '20' : colors.error + '20' }]}>
              <Text style={[typography.caption, { color: isAvailable ? colors.success : colors.error, fontWeight: '600' }]}>
                {isAvailable ? 'AVAILABLE FOR COLLAB' : 'BUSY'}
              </Text>
            </View>
          </View>
        </View>

        {/* Stats Row */}
        <View style={[styles.statsRow, { borderTopColor: colors.border }]}>
          <View style={styles.statItem}>
            <Text style={[typography.h3, { color: colors.text }]}>{projectsCount}</Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>Projects Done</Text>
          </View>
        </View>
      </View>

      {/* Edit Mode Toggle */}
      <View style={[styles.sectionHeader, { marginTop: spacing.xl }]}>
        <Text style={[typography.h3, { color: colors.text }]}>Profile Details</Text>
        <TouchableOpacity onPress={() => isEditing ? handleSaveProfile() : setIsEditing(true)}>
          {saving ? <ActivityIndicator size="small" color={colors.primary} /> : (
            <Text style={{ color: colors.primary, fontWeight: '600' }}>
              {isEditing ? 'Save' : 'Edit'}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Details Card */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderRadius: radii.lg, borderColor: colors.border }]}>
        {isEditing ? (
          <>
            <View style={styles.inputGroup}>
              <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: spacing.xs }]}>Bio</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border, borderRadius: radii.md, minHeight: 80 }]}
                value={editBio}
                onChangeText={setEditBio}
                multiline
                textAlignVertical="top"
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: spacing.xs }]}>Contact Number</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
                value={editContact}
                onChangeText={setEditContact}
                keyboardType="phone-pad"
              />
            </View>
            <View style={[styles.inputGroup, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>Available for Collabs</Text>
              <Switch value={isAvailable} onValueChange={setIsAvailable} trackColor={{ true: colors.primary }} />
            </View>
            <View style={[styles.inputGroup, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
              <View>
                <Text style={[typography.caption, { color: colors.textSecondary }]}>Share Approximate Location</Text>
                <Text style={{ fontSize: 10, color: colors.textSecondary, marginTop: 2 }}>Others can find you on the map</Text>
              </View>
              <Switch value={shareLocation} onValueChange={setShareLocation} trackColor={{ true: colors.primary }} />
            </View>
          </>
        ) : (
          <>
            <View style={styles.detailRow}>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>Bio</Text>
              <Text style={[typography.body, { color: colors.text, marginTop: spacing.xs }]}>
                {profile?.bio || 'No bio provided.'}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>Contact</Text>
              <Text style={[typography.body, { color: colors.text, marginTop: spacing.xs }]}>
                {profile?.contact_number || 'No contact provided.'}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>Location Sharing</Text>
              <Text style={[typography.body, { color: colors.text, marginTop: spacing.xs }]}>
                {profile?.share_location ? 'Opted In' : 'Opted Out'}
              </Text>
            </View>
          </>
        )}
      </View>




      {/* Billing & Payments */}
      <View style={[styles.sectionHeader, { marginTop: spacing.xl }]}>
        <Text style={[typography.h3, { color: colors.text }]}>Billing & Payments</Text>
      </View>
      <TouchableOpacity 
        style={[styles.card, { backgroundColor: colors.surface, borderRadius: radii.lg, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
        onPress={() => router.push('/(user)/transaction-history')}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="receipt-outline" size={24} color={colors.primary} style={{ marginRight: spacing.sm }} />
          <Text style={[typography.body, { color: colors.text, fontWeight: '600' }]}>Transaction History</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
      </TouchableOpacity>

      {/* Danger Zone */}
      <View style={[styles.sectionHeader, { marginTop: spacing.xl }]}>
        <Text style={[typography.h3, { color: colors.error }]}>Danger Zone</Text>
      </View>
      <TouchableOpacity 
        style={[styles.card, { backgroundColor: colors.error + '10', borderRadius: radii.lg, borderColor: colors.error + '40', alignItems: 'center' }]}
        onPress={handleDeleteAccount}
      >
        <Text style={[typography.body, { color: colors.error, fontWeight: '600' }]}>Delete Account</Text>
      </TouchableOpacity>

      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 20,
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    marginRight: 16,
    overflow: 'hidden',
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadOverlay: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerInfo: {
    flex: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  statsRow: {
    flexDirection: 'row',
    paddingTop: 16,
    borderTopWidth: 1,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: '100%',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  detailRow: {
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  input: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  actionBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  }
});
