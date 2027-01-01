import React, { useEffect, useState } from 'react';
import { Modal, Platform, Share, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../../constants/theme';
import dashboardStyles from '../../styles/dashboardStyles';
import AppButton from '../AppButton';

async function copyText(text) {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to execCommand below
    }
  }

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }

  try {
    await Share.share({ message: text });
    return true;
  } catch {
    return false;
  }
}

export default function TemporaryCredentialsModal({
  visible,
  title = 'User Created Successfully',
  warningMessage = 'Share these credentials securely with the new user. The temporary password will be displayed only once. The user must change it during their first login.',
  credentials,
  onClose,
}) {
  const [copyFeedback, setCopyFeedback] = useState('');

  useEffect(() => {
    if (!visible) {
      setCopyFeedback('');
    }
  }, [visible]);

  const handleCopy = async (label, value) => {
    if (!value) return;
    const ok = await copyText(value);
    setCopyFeedback(
      ok ? `${label} copied.` : `Unable to copy automatically. Please select and copy ${label}.`,
    );
  };

  const allCredentialsText = credentials
    ? [
        'Vimtech Calibration – Login Credentials',
        '',
        `Username: ${credentials.username}`,
        `Temporary Password: ${credentials.temporary_password}`,
        ...(credentials.user_type_label ? [`User Type: ${credentials.user_type_label}`] : []),
        '',
        'Please log in and change your password immediately.',
      ].join('\n')
    : '';

  return (
    <Modal
      visible={visible && Boolean(credentials)}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={dashboardStyles.confirmBackdrop}>
        <View accessibilityViewIsModal style={styles.card}>
          <View style={styles.successIconWrap}>
            <Feather name="check-circle" size={30} color="#18794e" />
          </View>
          <Text style={styles.title}>{title}</Text>

          <View style={styles.warningBox}>
            <Feather name="alert-triangle" size={18} color="#8a5a12" />
            <Text style={styles.warningText}>{warningMessage}</Text>
          </View>

          {credentials ? (
            <View style={styles.detailsBox}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Username</Text>
                <Text selectable style={styles.detailValue}>
                  {credentials.username}
                </Text>
              </View>
              {credentials.email ? (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Email</Text>
                  <Text selectable style={styles.detailValue}>
                    {credentials.email}
                  </Text>
                </View>
              ) : null}
              {credentials.phone_number ? (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Phone Number</Text>
                  <Text selectable style={styles.detailValue}>
                    {credentials.phone_number}
                  </Text>
                </View>
              ) : null}
              {credentials.user_type_label ? (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>User Type</Text>
                  <Text selectable style={styles.detailValue}>
                    {credentials.user_type_label}
                  </Text>
                </View>
              ) : null}
              <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
                <Text style={styles.detailLabel}>Temporary Password</Text>
                <Text selectable style={styles.passwordValue}>
                  {credentials.temporary_password}
                </Text>
              </View>
            </View>
          ) : null}

          {copyFeedback ? <Text style={styles.copyFeedback}>{copyFeedback}</Text> : null}

          <View style={styles.copyButtonsGrid}>
            <AppButton
              label="Copy Username"
              icon="copy"
              variant="outline"
              style={styles.actionBtn}
              onPress={() => handleCopy('Username', credentials?.username)}
            />
            <AppButton
              label="Copy Temporary Password"
              icon="key"
              variant="outline"
              style={styles.actionBtn}
              onPress={() => handleCopy('Temporary password', credentials?.temporary_password)}
            />
            <AppButton
              label="Copy All Credentials"
              icon="clipboard"
              variant="outline"
              style={styles.actionBtn}
              onPress={() => handleCopy('All credentials', allCredentialsText)}
            />
          </View>

          <View style={styles.doneRow}>
            <AppButton
              label="Done / Close"
              icon="check"
              style={styles.doneBtn}
              onPress={onClose}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 540,
    padding: 24,
    borderRadius: 18,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  successIconWrap: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#def5e9',
    marginBottom: 12,
  },
  title: {
    color: theme.colors.primaryDark,
    fontFamily: 'LeagueSpartan',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 14,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#f2cf8b',
    backgroundColor: '#fff8e7',
    marginBottom: 16,
  },
  warningText: {
    flex: 1,
    color: '#8a5a12',
    fontFamily: 'Montserrat',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },
  detailsBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: '#f6fbfd',
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  detailRow: {
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#e2f3f6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  detailLabel: {
    color: theme.colors.textMuted,
    fontFamily: 'Montserrat',
    fontSize: 12,
    fontWeight: '600',
  },
  detailValue: {
    color: theme.colors.text,
    fontFamily: 'Montserrat',
    fontSize: 13,
    fontWeight: '700',
  },
  passwordValue: {
    color: theme.colors.primaryDark,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 14,
    fontWeight: '700',
    backgroundColor: '#e6f8fc',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  copyFeedback: {
    color: '#18794e',
    fontFamily: 'Montserrat',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 12,
  },
  copyButtonsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 14,
  },
  actionBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: 'auto',
  },
  doneRow: {
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#e2f3f6',
  },
  doneBtn: {
    minWidth: 160,
    alignSelf: 'center',
  },
});
