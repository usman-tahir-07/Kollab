import React, { useState } from 'react';
import { Modal, View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { useTheme } from '../hooks/useTheme';
import { supabase } from '../services/supabase';
import { useCustomAlert } from '@/context/CustomAlertContext';

interface ReportModalProps {
  visible: boolean;
  onClose: () => void;
  reportedProfileId?: string;
  reportedPostId?: string;
}

export const ReportModal = ({ visible, onClose, reportedProfileId, reportedPostId }: ReportModalProps) => {
  const { colors, typography, spacing, radii } = useTheme();
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const { showAlert } = useCustomAlert();

  const handleSubmit = async () => {
    if (!reason.trim()) {
      showAlert('Required', 'Please enter a reason for reporting.');
      return;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        throw new Error('You must be logged in to report.');
      }

      const { error } = await supabase.from('reports').insert({
        reporter_id: user.id,
        reported_profile_id: reportedProfileId || null,
        reported_post_id: reportedPostId || null,
        reason: reason.trim(),
        status: 'PENDING',
      });

      if (error) throw error;

      showAlert('Report Submitted', 'Thank you. Our admins will review this shortly.');
      setReason('');
      onClose();
    } catch (error: any) {
      showAlert('Error', error.message || 'Failed to submit report');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView 
        style={styles.overlay} 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.modalContent, { backgroundColor: colors.surfaceElevated, borderRadius: radii.lg, borderColor: colors.border }]}>
          <Text style={[typography.h3, { color: colors.text, marginBottom: spacing.md }]}>Report</Text>
          
          <Text style={[typography.bodySmall, { color: colors.textSecondary, marginBottom: spacing.xs }]}>
            Please describe the issue:
          </Text>
          
          <TextInput
            style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border, borderRadius: radii.md }]}
            placeholder="Spam, inappropriate content, etc."
            placeholderTextColor={colors.textSecondary}
            multiline
            numberOfLines={4}
            value={reason}
            onChangeText={setReason}
            textAlignVertical="top"
          />

          <View style={[styles.footer, { marginTop: spacing.lg }]}>
            <TouchableOpacity 
              style={[styles.button, { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1, borderRadius: radii.md }]}
              onPress={onClose}
              disabled={loading}
            >
              <Text style={[typography.body, { color: colors.text }]}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.button, { backgroundColor: colors.error, borderRadius: radii.md }]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={[typography.body, { color: '#fff', fontWeight: '600' }]}>Submit Report</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
    padding: 24,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  input: {
    height: 100,
    borderWidth: 1,
    padding: 12,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  }
});
