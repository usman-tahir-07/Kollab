import React, { useEffect, useRef } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import * as QueryParams from 'expo-auth-session/build/QueryParams';
import { supabase } from '@/services/supabase';
import { useCustomAlert } from '@/context/CustomAlertContext';
import { useTheme } from '@/hooks/useTheme';

export default function OAuthCallback() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const { showAlert } = useCustomAlert();
  const { colors, typography } = useTheme();
  const processed = useRef(false);

  useEffect(() => {
    const processOAuth = async () => {
      if (processed.current) return;
      
      try {
        const rawUrl = (params.url as string) || Linking.useURL();
        if (!rawUrl) return;
        
        processed.current = true;

        const { params: parsedParams, errorCode } = QueryParams.getQueryParams(rawUrl);
        if (errorCode) throw new Error(errorCode);
        
        const { access_token, refresh_token } = parsedParams;
        if (!access_token || !refresh_token) {
           return;
        }

        const { data, error } = await supabase.auth.setSession({
          access_token,
          refresh_token,
        });

        if (error) throw error;

        const user = data.session?.user;
        if (!user) throw new Error('No user found in session');

        if (!user.email?.endsWith('@skt.umt.edu.pk')) {
          await supabase.auth.signOut();
          showAlert('Error', 'Please sign in with your university Google account (@skt.umt.edu.pk)');
          router.replace('/(auth)/login');
          return;
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select('id, full_name, bio, contact_number, skill_category_id')
          .eq('user_id', user.id)
          .single();

        if (!profile) {
          const { error: profileError } = await supabase
            .from('profiles')
            .insert({
              user_id: user.id,
              full_name: user.user_metadata?.full_name || 'Student',
              email: user.email,
              role: 'STUDENT',
              avatar_url: user.user_metadata?.avatar_url || null,
            });
            
          if (profileError) throw profileError;
          router.replace('/(auth)/complete-profile');
        } else {
          // Check if profile is complete
          if (!profile.bio || !profile.contact_number || !profile.skill_category_id) {
            router.replace('/(auth)/complete-profile');
          } else {
            router.replace('/(user)');
          }
        }

      } catch (err: any) {
        console.error('OAuth Callback Error:', err);
        showAlert('Error', err.message || 'OAuth authentication failed.');
        router.replace('/(auth)/login');
      }
    };

    processOAuth();
  }, [params.url]);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[typography.body, { color: colors.text, marginTop: 10 }]}>Verifying authentication...</Text>
    </View>
  );
}
