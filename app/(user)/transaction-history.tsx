import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import Animated, { SlideInRight, SlideOutRight, FadeIn } from 'react-native-reanimated';

import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { useAuth } from '@/context/AuthContext';
import { useCustomAlert } from '@/context/CustomAlertContext';

export default function TransactionHistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, typography, spacing, radii } = useTheme();
  const { profile } = useAuth();
  const { showAlert } = useCustomAlert();

  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchTransactions = async () => {
    if (!profile?.id) return;
    
    try {
      const { data, error } = await supabase
        .from('post_boosts')
        .select(`
          id, tier, amount, currency, status, created_at,
          collaboration_posts(title)
        `)
        .eq('purchaser_id', profile.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTransactions(data || []);
    } catch (err: any) {
      console.error(err);
      showAlert('Error', 'Could not load transaction history.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [profile?.id]);

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 100 }}>
        <Ionicons name="receipt-outline" size={64} color={colors.border} />
        <Text style={[typography.h3, { color: colors.text, marginTop: spacing.md }]}>No Transactions Yet</Text>
        <Text style={[typography.body, { color: colors.textSecondary, marginTop: spacing.xs, textAlign: 'center', paddingHorizontal: spacing.xl }]}>
          When you boost a post, your payment receipts will appear here.
        </Text>
      </View>
    );
  };

  const renderItem = ({ item }: { item: any }) => {
    const isSuccess = item.status === 'succeeded';
    
    return (
      <Animated.View entering={FadeIn} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md }]}>
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[typography.h3, { color: colors.text }]} numberOfLines={1}>
              {item.collaboration_posts?.title || 'Unknown Post'}
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
              {new Date(item.created_at).toLocaleDateString()} • {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: isSuccess ? colors.success + '20' : colors.error + '20' }]}>
            <Text style={[typography.caption, { color: isSuccess ? colors.success : colors.error, fontWeight: 'bold' }]}>
              {item.status.toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.cardFooter}>
          <View>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>Tier</Text>
            <Text style={[typography.body, { color: colors.text, fontWeight: '600' }]}>
              {item.tier === 'BASIC_3DAY' ? 'Basic (3 Days)' : item.tier === 'PRO_7DAY' ? 'Pro (7 Days)' : item.tier}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>Amount</Text>
            <Text style={[typography.h3, { color: colors.text }]}>Rs. {item.amount}</Text>
          </View>
        </View>
      </Animated.View>
    );
  };

  return (
    <Animated.View entering={SlideInRight} exiting={SlideOutRight} style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={{ paddingTop: insets.top, paddingHorizontal: spacing.md, paddingBottom: spacing.sm, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <TouchableOpacity style={{ padding: spacing.sm, marginLeft: -spacing.sm }} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[typography.h3, { color: colors.text, marginLeft: spacing.sm }]}>Transaction History</Text>
      </View>

      <View style={{ flex: 1 }}>
        {loading && transactions.length === 0 ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <FlashList
            data={transactions}
            renderItem={renderItem}
            // @ts-ignore
            estimatedItemSize={120}
            contentContainerStyle={{ padding: spacing.md, paddingBottom: insets.bottom + spacing.xl }}
            ListEmptyComponent={renderEmpty}
            onRefresh={() => {
              setRefreshing(true);
              fetchTransactions();
            }}
            refreshing={refreshing}
          />
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginLeft: 12,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(150,150,150,0.1)',
    marginVertical: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  }
});
