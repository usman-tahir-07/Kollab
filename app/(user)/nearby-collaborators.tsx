import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import { supabase } from '@/services/supabase';
import { useAuth } from '@/context/AuthContext';
import { applyPrivacyOffset, getHaversineDistance } from '@/utils/location';
import { FlashList } from '@shopify/flash-list';
import { UserCard } from '@/components/UserCard';
import { DiscoveryProfile } from '@/types/database.types';

type ViewMode = 'MAP' | 'LIST';

export default function NearbyCollaboratorsScreen() {
  const { colors, typography, spacing, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const currentUserId = session?.user.id;

  const [mode, setMode] = useState<ViewMode>('MAP');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  
  const [myLocation, setMyLocation] = useState<{lat: number, lng: number} | null>(null);
  const [collaborators, setCollaborators] = useState<(DiscoveryProfile & { distance: number, safeLat: number, safeLng: number })[]>([]);

  useEffect(() => {
    fetchNearbyData();
  }, []);

  const fetchNearbyData = async () => {
    try {
      setLoading(true);
      setErrorMsg('');

      // 1. Get my location
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setErrorMsg('Permission to access location was denied. Cannot show nearby collaborators.');
        setLoading(false);
        return;
      }

      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const myLat = loc.coords.latitude;
      const myLng = loc.coords.longitude;
      setMyLocation({ lat: myLat, lng: myLng });

      // 2. Fetch opted-in users
      const { data, error } = await supabase
        .from('profiles')
        .select(`
          id,
          user_id,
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
          location_lat,
          location_lng,
          share_location,
          skill_categories ( name ),
          profile_skills ( skill_name, endorsement_count )
        `)
        .eq('share_location', true)
        .eq('role', 'STUDENT')
        .is('deleted_at', null);

      if (error) throw error;

      // 3. Process data
      const processed = (data as any[])
        .filter(p => p.location_lat && p.location_lng && p.user_id !== currentUserId)
        .map(p => {
          const distance = getHaversineDistance(myLat, myLng, p.location_lat, p.location_lng);
          const { lat: safeLat, lng: safeLng } = applyPrivacyOffset(p.location_lat, p.location_lng);
          return {
            ...p,
            distance,
            safeLat,
            safeLng
          };
        });

      // Sort by distance ascending
      processed.sort((a, b) => a.distance - b.distance);
      setCollaborators(processed);

    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to fetch nearby collaborators');
    } finally {
      setLoading(false);
    }
  };

  const handleContact = async (themId: string) => {
    try {
      if (!currentUserId || !themId) return;
      
      const { data: existing } = await supabase
        .from('conversations')
        .select('id')
        .or(`and(participant_one_id.eq.${currentUserId},participant_two_id.eq.${themId}),and(participant_one_id.eq.${themId},participant_two_id.eq.${currentUserId})`)
        .single();

      if (existing) {
        router.push(`/chat/${existing.id}` as any);
        return;
      }

      const { data: newConv, error } = await supabase
        .from('conversations')
        .insert({
          participant_one_id: currentUserId,
          participant_two_id: themId
        })
        .select('id')
        .single();

      if (error) throw error;
      if (newConv) {
        router.push(`/chat/${newConv.id}` as any);
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (errorMsg) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center', padding: spacing.xl }}>
        <Ionicons name="warning-outline" size={48} color={colors.error} />
        <Text style={[typography.body, { color: colors.text, textAlign: 'center', marginTop: spacing.md }]}>{errorMsg}</Text>
        <TouchableOpacity style={[styles.btn, { backgroundColor: colors.primary, marginTop: spacing.lg }]} onPress={() => router.back()}>
          <Text style={{ color: '#fff', fontWeight: 'bold' }}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top, backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 8 }}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[typography.h3, { color: colors.text, flex: 1, marginLeft: 8 }]}>Nearby Collaborators</Text>
        
        {/* Toggle */}
        <View style={[styles.toggleContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <TouchableOpacity 
            style={[styles.toggleBtn, mode === 'MAP' && { backgroundColor: colors.primary }]}
            onPress={() => setMode('MAP')}
          >
            <Ionicons name="map-outline" size={16} color={mode === 'MAP' ? '#fff' : colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.toggleBtn, mode === 'LIST' && { backgroundColor: colors.primary }]}
            onPress={() => setMode('LIST')}
          >
            <Ionicons name="list-outline" size={16} color={mode === 'LIST' ? '#fff' : colors.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Content */}
      {mode === 'MAP' ? (
        <MapView
          style={{ flex: 1 }}
          initialRegion={{
            latitude: myLocation?.lat || 31.5204,
            longitude: myLocation?.lng || 74.3587,
            latitudeDelta: 0.1,
            longitudeDelta: 0.1,
          }}
          showsUserLocation={true}
        >
          {collaborators.map(c => (
            <Marker
              key={c.id}
              coordinate={{ latitude: c.safeLat, longitude: c.safeLng }}
              title={c.full_name}
              description={`${c.skill_categories?.name || 'Student'} • ~${c.distance.toFixed(1)} km away`}
              onCalloutPress={() => router.push(`/skill-detail/${c.id}` as any)}
            />
          ))}
        </MapView>
      ) : (
        <View style={{ flex: 1, paddingHorizontal: spacing.md, paddingTop: spacing.md }}>
          <FlashList
            data={collaborators}
            renderItem={({ item }) => (
              <View>
                <UserCard
                  profile={item}
                  onPressProfile={(id) => router.push(`/skill-detail/${id}` as any)}
                  onPressContact={handleContact}
                />
                <Text style={[typography.caption, { color: colors.primary, textAlign: 'right', marginTop: -12, marginBottom: 16, marginRight: 8, fontWeight: '600' }]}>
                  ~{item.distance.toFixed(1)} km away
                </Text>
              </View>
            )}
            // @ts-ignore
            estimatedItemSize={220}
            ListEmptyComponent={
              <View style={{ padding: spacing.xl, alignItems: 'center' }}>
                <Text style={[typography.body, { color: colors.textSecondary }]}>No nearby collaborators found.</Text>
              </View>
            }
          />
        </View>
      )}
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
  toggleContainer: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 20,
    overflow: 'hidden',
  },
  toggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  btn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  }
});
