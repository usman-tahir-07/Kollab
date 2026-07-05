import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useStripe } from '@stripe/stripe-react-native';
import Animated, { SlideInRight, SlideOutRight, FadeIn } from 'react-native-reanimated';

import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { AnimatedButton } from '@/components/AnimatedButton';

type Tier = 'BASIC_3DAY' | 'PRO_7DAY';

export default function BoostCheckoutScreen() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, typography, spacing, radii } = useTheme();
  
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const [selectedTier, setSelectedTier] = useState<Tier>('BASIC_3DAY');
  const [isProcessing, setIsProcessing] = useState(false);
  
  const [paymentStatus, setPaymentStatus] = useState<'idle' | 'success' | 'failure'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const handleCheckout = async () => {
    if (!postId) return;
    
    try {
      setIsProcessing(true);
      setErrorMessage('');
      
      const { data, error } = await supabase.functions.invoke('create-payment-intent', {
        body: { post_id: postId, tier: selectedTier }
      });

      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);

      const { clientSecret } = data;
      
      const initResponse = await initPaymentSheet({
        paymentIntentClientSecret: clientSecret,
        merchantDisplayName: 'Kollab Platform',
        returnURL: 'kollabtemp://payment-return',
      });

      if (initResponse.error) {
        throw new Error(initResponse.error.message);
      }

      const paymentResponse = await presentPaymentSheet();

      if (paymentResponse.error) {
        if (paymentResponse.error.code === 'Canceled') {
          // Just close sheet, don't show failure screen
          return;
        }
        throw new Error(paymentResponse.error.message);
      }

      setPaymentStatus('success');

    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || 'Payment could not be completed.');
      setPaymentStatus('failure');
    } finally {
      setIsProcessing(false);
    }
  };

  if (paymentStatus === 'success') {
    return (
      <Animated.View entering={FadeIn} style={[styles.center, { backgroundColor: colors.background, flex: 1, padding: spacing.xl }]}>
        <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: colors.success + '20', justifyContent: 'center', alignItems: 'center', marginBottom: spacing.lg }}>
          <Ionicons name="checkmark-circle" size={60} color={colors.success} />
        </View>
        <Text style={[typography.h1, { color: colors.text, textAlign: 'center', marginBottom: spacing.sm }]}>Payment Successful!</Text>
        <Text style={[typography.body, { color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.xxl }]}>
          Your post is now boosted and will reach more collaborators. It may take a moment to reflect on your profile.
        </Text>
        <AnimatedButton 
          style={[styles.btn, { backgroundColor: colors.primary, borderRadius: radii.md, width: '100%' }]}
          onPress={() => router.back()}
        >
          <Text style={[typography.body, { color: '#fff', fontWeight: 'bold' }]}>Back to Post</Text>
        </AnimatedButton>
      </Animated.View>
    );
  }

  if (paymentStatus === 'failure') {
    return (
      <Animated.View entering={FadeIn} style={[styles.center, { backgroundColor: colors.background, flex: 1, padding: spacing.xl }]}>
        <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: colors.error + '20', justifyContent: 'center', alignItems: 'center', marginBottom: spacing.lg }}>
          <Ionicons name="close-circle" size={60} color={colors.error} />
        </View>
        <Text style={[typography.h1, { color: colors.text, textAlign: 'center', marginBottom: spacing.sm }]}>Payment Failed</Text>
        <Text style={[typography.body, { color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.xxl }]}>
          {errorMessage}
        </Text>
        <AnimatedButton 
          style={[styles.btn, { backgroundColor: colors.primary, borderRadius: radii.md, width: '100%', marginBottom: spacing.md }]}
          onPress={() => setPaymentStatus('idle')}
        >
          <Text style={[typography.body, { color: '#fff', fontWeight: 'bold' }]}>Try Again</Text>
        </AnimatedButton>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={[typography.body, { color: colors.textSecondary }]}>Cancel</Text>
        </TouchableOpacity>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={SlideInRight} exiting={SlideOutRight} style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={{ paddingTop: insets.top, paddingHorizontal: spacing.md, paddingBottom: spacing.sm, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <TouchableOpacity style={{ padding: spacing.sm, marginLeft: -spacing.sm }} onPress={() => router.back()}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[typography.h3, { color: colors.text, marginLeft: spacing.sm }]}>Boost Your Post</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.md }}>
        <Text style={[typography.body, { color: colors.textSecondary, marginBottom: spacing.xl }]}>
          Select a promotion tier to bump your post to the top of the Discovery feed and reach more potential collaborators.
        </Text>

        {/* Basic Tier */}
        <TouchableOpacity 
          style={[
            styles.tierCard, 
            { 
              backgroundColor: colors.surface, 
              borderColor: selectedTier === 'BASIC_3DAY' ? colors.primary : colors.border,
              borderRadius: radii.lg 
            }
          ]}
          onPress={() => setSelectedTier('BASIC_3DAY')}
          activeOpacity={0.8}
        >
          <View style={styles.tierHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name={selectedTier === 'BASIC_3DAY' ? "radio-button-on" : "radio-button-off"} size={24} color={selectedTier === 'BASIC_3DAY' ? colors.primary : colors.textSecondary} />
              <Text style={[typography.h2, { color: colors.text, marginLeft: spacing.sm }]}>Basic Boost</Text>
            </View>
            <Text style={[typography.h3, { color: colors.text }]}>Rs. 199</Text>
          </View>
          <Text style={[typography.body, { color: colors.textSecondary, marginTop: spacing.md, paddingLeft: 32 }]}>
            • Highlighted in Discovery feed{'\n'}
            • Active for 3 days{'\n'}
            • Up to 2x more visibility
          </Text>
        </TouchableOpacity>

        {/* Pro Tier */}
        <TouchableOpacity 
          style={[
            styles.tierCard, 
            { 
              backgroundColor: colors.surface, 
              borderColor: selectedTier === 'PRO_7DAY' ? colors.primary : colors.border,
              borderRadius: radii.lg,
              marginTop: spacing.md
            }
          ]}
          onPress={() => setSelectedTier('PRO_7DAY')}
          activeOpacity={0.8}
        >
          <View style={{ position: 'absolute', top: -12, right: 16, backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, zIndex: 10 }}>
            <Text style={[typography.caption, { color: '#fff', fontWeight: 'bold' }]}>RECOMMENDED</Text>
          </View>
          
          <View style={styles.tierHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name={selectedTier === 'PRO_7DAY' ? "radio-button-on" : "radio-button-off"} size={24} color={selectedTier === 'PRO_7DAY' ? colors.primary : colors.textSecondary} />
              <Text style={[typography.h2, { color: colors.text, marginLeft: spacing.sm }]}>Pro Boost</Text>
            </View>
            <Text style={[typography.h3, { color: colors.text }]}>Rs. 399</Text>
          </View>
          <Text style={[typography.body, { color: colors.textSecondary, marginTop: spacing.md, paddingLeft: 32 }]}>
            • Pinned to top of Discovery feed{'\n'}
            • Active for 7 days{'\n'}
            • Special 'PRO' badge{'\n'}
            • Up to 5x more visibility
          </Text>
        </TouchableOpacity>

      </ScrollView>

      {/* Checkout Footer */}
      <View style={[styles.footer, { paddingBottom: insets.bottom || spacing.md, borderTopColor: colors.border, backgroundColor: colors.surfaceElevated }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
          <Text style={[typography.body, { color: colors.textSecondary }]}>Total to pay</Text>
          <Text style={[typography.h2, { color: colors.text }]}>Rs. {selectedTier === 'BASIC_3DAY' ? '199' : '399'}</Text>
        </View>
        <AnimatedButton 
          style={[styles.btn, { backgroundColor: colors.primary, borderRadius: radii.md }]}
          onPress={handleCheckout}
          disabled={isProcessing}
        >
          {isProcessing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={[typography.body, { color: '#fff', fontWeight: 'bold' }]}>Pay & Boost Now</Text>
          )}
        </AnimatedButton>
        <Text style={[typography.caption, { color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm }]}>
          Secured by Stripe
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  tierCard: {
    padding: 20,
    borderWidth: 2,
  },
  tierHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
  btn: {
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
  }
});
