import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ActivityIndicator, Modal, ScrollView, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import Animated, { FadeIn, SlideInDown, SlideOutDown } from 'react-native-reanimated';

import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';
import { useCustomAlert } from '@/context/CustomAlertContext';

export default function AdminReportsScreen() {
  const { colors, typography, spacing, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const { showAlert } = useCustomAlert();

  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal state
  const [selectedReport, setSelectedReport] = useState<any | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const fetchReports = async () => {
    try {
      const { data, error } = await supabase
        .from('reports')
        .select(`
          *,
          reporter:profiles!reports_reporter_id_fkey(id, full_name, email, avatar_url),
          reported_profile:profiles!reports_reported_profile_id_fkey(id, full_name, email, avatar_url, deleted_at),
          reported_post:collaboration_posts!reports_reported_post_id_fkey(id, title, description, deleted_at)
        `)
        .eq('status', 'PENDING')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setReports(data || []);
    } catch (error) {
      console.error('Error fetching reports:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchReports();
  }, []);

  const handleAction = async (action: 'RESOLVED' | 'DISMISSED') => {
    if (!selectedReport) return;
    
    showAlert(
      `${action === 'RESOLVED' ? 'Resolve' : 'Dismiss'} Report`,
      action === 'RESOLVED' 
        ? 'Are you sure? This will SOFT DELETE the reported content and mark the report as resolved.'
        : 'Are you sure you want to dismiss this report? The content will remain active.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: action === 'RESOLVED' ? 'Resolve & Remove' : 'Dismiss',
          style: action === 'RESOLVED' ? 'destructive' : 'default',
          onPress: async () => {
            setActionLoading(true);
            try {
              const now = new Date().toISOString();

              // 1. If resolving, soft-delete the reported content
              if (action === 'RESOLVED') {
                if (selectedReport.reported_profile_id) {
                  const { error } = await supabase
                    .from('profiles')
                    .update({ deleted_at: now })
                    .eq('id', selectedReport.reported_profile_id);
                  if (error) throw error;
                } else if (selectedReport.reported_post_id) {
                  const { error } = await supabase
                    .from('collaboration_posts')
                    .update({ deleted_at: now })
                    .eq('id', selectedReport.reported_post_id);
                  if (error) throw error;
                }
              }

              // 2. Update the report status and admin notes
              const { error: reportError } = await supabase
                .from('reports')
                .update({ 
                  status: action,
                  admin_notes: adminNotes.trim() || null,
                  updated_at: now 
                })
                .eq('id', selectedReport.id);
                
              if (reportError) throw reportError;
              
              // 3. Update local state
              setReports(prev => prev.filter(r => r.id !== selectedReport.id));
              setSelectedReport(null);
              setAdminNotes('');
              
              showAlert('Success', `Report has been ${action.toLowerCase()}.`);
            } catch (err: any) {
              showAlert('Error', err.message || `Failed to process report.`);
            } finally {
              setActionLoading(false);
            }
          }
        }
      ]
    );
  };

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xxl, marginTop: 40 }}>
        <Ionicons name="shield-checkmark-outline" size={64} color={colors.success} />
        <Text style={[typography.h3, { color: colors.text, marginTop: spacing.md }]}>All Caught Up!</Text>
        <Text style={[typography.body, { color: colors.textSecondary, textAlign: 'center', marginTop: 8 }]}>
          There are no pending reports to review.
        </Text>
      </View>
    );
  };

  const renderReportCard = ({ item }: { item: any }) => {
    const isProfileReport = !!item.reported_profile_id;
    const targetName = isProfileReport 
      ? item.reported_profile?.full_name 
      : item.reported_post?.title;

    return (
      <TouchableOpacity
        onPress={() => {
          setSelectedReport(item);
          setAdminNotes(item.admin_notes || '');
        }}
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
        <View style={styles.cardHeader}>
          <View style={[styles.typeBadge, { backgroundColor: isProfileReport ? 'rgba(139, 92, 246, 0.1)' : 'rgba(59, 130, 246, 0.1)' }]}>
            <Ionicons name={isProfileReport ? "person" : "document-text"} size={14} color={isProfileReport ? '#8B5CF6' : '#3B82F6'} />
            <Text style={[typography.caption, { color: isProfileReport ? '#8B5CF6' : '#3B82F6', fontWeight: '600', marginLeft: 4 }]}>
              {isProfileReport ? 'PROFILE REPORT' : 'POST REPORT'}
            </Text>
          </View>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {new Date(item.created_at).toLocaleDateString()}
          </Text>
        </View>

        <Text style={[typography.h3, { color: colors.text, marginTop: 12 }]} numberOfLines={1}>
          Target: {targetName || 'Unknown / Deleted'}
        </Text>
        
        <Text style={[typography.bodySmall, { color: colors.textSecondary, marginTop: 4 }]} numberOfLines={2}>
          Reason: {item.reason}
        </Text>

        <View style={[styles.reporterRow, { borderTopColor: colors.border }]}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>Reported by: </Text>
          <Text style={[typography.caption, { color: colors.text, fontWeight: '500' }]}>
            {item.reporter?.full_name || 'Unknown'}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <Animated.View entering={FadeIn} style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.sm }}>
        <Text style={[typography.h1, { color: colors.text }]}>Moderation Queue</Text>
        <Text style={[typography.body, { color: colors.textSecondary, marginTop: 4 }]}>Review and resolve pending reports.</Text>
      </View>

      <View style={{ flex: 1, paddingHorizontal: spacing.md, marginTop: spacing.md }}>
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : (
          <FlashList
            data={reports}
            renderItem={renderReportCard}
            // @ts-ignore
            estimatedItemSize={140}
            onRefresh={handleRefresh}
            refreshing={refreshing}
            ListEmptyComponent={renderEmpty}
            contentContainerStyle={{ paddingBottom: insets.bottom + 90 }}
          />
        )}
      </View>

      {/* Report Detail Modal */}
      <Modal visible={!!selectedReport} transparent animationType="none" onRequestClose={() => setSelectedReport(null)}>
        {selectedReport && (
          <View style={styles.modalOverlay}>
            <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setSelectedReport(null)} />
            
            <Animated.View 
              entering={SlideInDown.springify()} 
              exiting={SlideOutDown}
              style={[
                styles.modalContent, 
                { backgroundColor: colors.surfaceElevated, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl, paddingBottom: insets.bottom + spacing.md }
              ]}
            >
              <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
                <Text style={[typography.h3, { color: colors.text }]}>Report Details</Text>
                <TouchableOpacity onPress={() => setSelectedReport(null)} style={{ padding: spacing.xs }}>
                  <Ionicons name="close" size={24} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView contentContainerStyle={{ padding: spacing.md }}>
                
                {/* Target Info */}
                <View style={[styles.detailSection, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md }]}>
                  <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: 4 }]}>REPORTED CONTENT</Text>
                  {selectedReport.reported_profile_id ? (
                    <>
                      <Text style={[typography.h3, { color: colors.text }]}>{selectedReport.reported_profile?.full_name}</Text>
                      <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>{selectedReport.reported_profile?.email}</Text>
                      {!!selectedReport.reported_profile?.deleted_at && (
                        <Text style={[typography.caption, { color: colors.error, marginTop: 4, fontWeight: 'bold' }]}>ALREADY DELETED</Text>
                      )}
                    </>
                  ) : (
                    <>
                      <Text style={[typography.h3, { color: colors.text }]}>{selectedReport.reported_post?.title}</Text>
                      <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>{selectedReport.reported_post?.description}</Text>
                      {!!selectedReport.reported_post?.deleted_at && (
                        <Text style={[typography.caption, { color: colors.error, marginTop: 4, fontWeight: 'bold' }]}>ALREADY DELETED</Text>
                      )}
                    </>
                  )}
                </View>

                {/* Reason Info */}
                <View style={[styles.detailSection, { backgroundColor: 'rgba(239, 68, 68, 0.05)', borderColor: 'rgba(239, 68, 68, 0.2)', borderRadius: radii.md }]}>
                  <Text style={[typography.caption, { color: colors.error, marginBottom: 4 }]}>REASON FOR REPORT</Text>
                  <Text style={[typography.body, { color: colors.text }]}>{selectedReport.reason}</Text>
                </View>

                {/* Reporter Info */}
                <View style={[styles.detailSection, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md }]}>
                  <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: 4 }]}>REPORTED BY</Text>
                  <Text style={[typography.body, { color: colors.text, fontWeight: '500' }]}>{selectedReport.reporter?.full_name}</Text>
                  <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>{selectedReport.reporter?.email}</Text>
                </View>

                {/* Admin Notes */}
                <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: 8, marginTop: 16 }]}>ADMIN NOTES (Optional)</Text>
                <TextInput
                  style={[styles.textArea, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
                  placeholder="Add context to this resolution..."
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  value={adminNotes}
                  onChangeText={setAdminNotes}
                />

                <View style={{ flexDirection: 'row', gap: 12, marginTop: spacing.xl }}>
                  <TouchableOpacity 
                    style={[styles.actionBtn, { flex: 1, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radii.md }]}
                    onPress={() => handleAction('DISMISSED')}
                    disabled={actionLoading}
                  >
                    <Text style={[typography.body, { color: colors.text, fontWeight: '600' }]}>Dismiss</Text>
                  </TouchableOpacity>

                  <TouchableOpacity 
                    style={[styles.actionBtn, { flex: 1, backgroundColor: colors.error, borderRadius: radii.md }]}
                    onPress={() => handleAction('RESOLVED')}
                    disabled={actionLoading || !!selectedReport.reported_profile?.deleted_at || !!selectedReport.reported_post?.deleted_at}
                  >
                    {actionLoading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={[typography.body, { color: '#fff', fontWeight: 'bold' }]}>Resolve & Remove</Text>
                    )}
                  </TouchableOpacity>
                </View>

              </ScrollView>
            </Animated.View>
          </View>
        )}
      </Modal>

    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  reporterRow: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  detailSection: {
    padding: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  textArea: {
    height: 100,
    borderWidth: 1,
    padding: 16,
  },
  actionBtn: {
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  }
});
