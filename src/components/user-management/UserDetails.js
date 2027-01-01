import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import theme from '../../constants/theme';
import dashboardStyles from '../../styles/dashboardStyles';
import usePermissions from '../../permissions/usePermissions';
import { getUserById } from '../../services/userService';
import AppButton from '../AppButton';
import {
  PasswordSetupStatusBadge,
  UserAccountStatusBadge,
  formatUserTypeName,
} from './UserStatus';

function formatDateTime(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getFullYear()} ${date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export default function UserDetails({
  session,
  onSessionUpdate,
  onUnauthorized,
  onPasswordChangeRequired,
  userId,
  userTypeOptions = [],
  refreshToken = 0,
  onBack,
  onEdit,
  onActivate,
  onDeactivate,
  onResetPassword,
  onDelete,
}) {
  const { can, refreshPermissions } = usePermissions();
  const canEdit = can('user_management', 'update_user');
  const canActivate = can('user_management', 'activate_user');
  const canDeactivate = can('user_management', 'deactivate_user');
  const canResetPassword = can('user_management', 'reset_user_password');
  const canDelete = can('user_management', 'delete_user');

  const [record, setRecord] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await getUserById(session, userId, onSessionUpdate);
      setRecord(data);
    } catch (err) {
      if (err?.status === 401 && onUnauthorized) {
        onUnauthorized();
        return;
      }
      if (err?.status === 403) {
        const msg = String(err?.message || '').toLowerCase();
        if (msg.includes('password change is required') && onPasswordChangeRequired) {
          onPasswordChangeRequired(err);
          return;
        }
        refreshPermissions();
      }
      setError(err?.message || 'Unable to load user details.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [userId, refreshToken]);

  if (isLoading) {
    return (
      <View style={dashboardStyles.profileState}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={dashboardStyles.profileStateText}>Loading user details…</Text>
      </View>
    );
  }

  if (error || !record) {
    return (
      <View style={styles.card}>
        <Text accessibilityRole="alert" style={dashboardStyles.formError}>
          {error || 'User record not found.'}
        </Text>
        <View style={styles.actions}>
          <AppButton label="Back to Users" icon="arrow-left" variant="outline" onPress={onBack} style={styles.btn} />
          {error ? <AppButton label="Retry" icon="refresh-cw" onPress={load} style={styles.btn} /> : null}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={dashboardStyles.formSectionTitle}>User Details</Text>

      <View style={dashboardStyles.profileRow}>
        <Text style={dashboardStyles.profileLabel}>Username</Text>
        <Text selectable style={dashboardStyles.profileValue}>{record.username || '-'}</Text>
      </View>
      <View style={dashboardStyles.profileRow}>
        <Text style={dashboardStyles.profileLabel}>Email</Text>
        <Text selectable style={dashboardStyles.profileValue}>{record.email || '-'}</Text>
      </View>
      <View style={dashboardStyles.profileRow}>
        <Text style={dashboardStyles.profileLabel}>Phone Number</Text>
        <Text selectable style={dashboardStyles.profileValue}>{record.phone_number || '-'}</Text>
      </View>
      <View style={dashboardStyles.profileRow}>
        <Text style={dashboardStyles.profileLabel}>User Type</Text>
        <Text selectable style={dashboardStyles.profileValue}>
          {formatUserTypeName(record.user_type, userTypeOptions)}
        </Text>
      </View>
      <View style={dashboardStyles.profileRow}>
        <Text style={dashboardStyles.profileLabel}>Account Status</Text>
        <UserAccountStatusBadge isActive={Boolean(record.is_active)} />
      </View>
      <View style={dashboardStyles.profileRow}>
        <Text style={dashboardStyles.profileLabel}>Password Setup Status</Text>
        <PasswordSetupStatusBadge mustChangePassword={record.must_change_password} />
      </View>
      <View style={[dashboardStyles.profileRow, dashboardStyles.profileRowLast]}>
        <Text style={dashboardStyles.profileLabel}>Date Joined</Text>
        <Text selectable style={dashboardStyles.profileValue}>{formatDateTime(record.date_joined)}</Text>
      </View>

      <View style={styles.actions}>
        <AppButton label="Back to Users" icon="arrow-left" variant="outline" onPress={onBack} style={styles.btn} />
        {canEdit ? (
          <AppButton label="Edit User" icon="edit-2" variant="outline" onPress={() => onEdit(record.id)} style={styles.btn} />
        ) : null}
        {record.is_active && canDeactivate ? (
          <AppButton label="Deactivate" icon="user-x" variant="outline" onPress={() => onDeactivate(record)} style={styles.btn} />
        ) : null}
        {!record.is_active && canActivate ? (
          <AppButton label="Activate" icon="user-check" variant="outline" onPress={() => onActivate(record)} style={styles.btn} />
        ) : null}
        {canResetPassword ? (
          <AppButton label="Reset Password" icon="key" variant="outline" onPress={() => onResetPassword(record)} style={styles.btn} />
        ) : null}
        {canDelete ? (
          <AppButton label="Delete User" icon="trash-2" variant="danger" onPress={() => onDelete(record)} style={styles.btn} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    padding: 22,
    borderRadius: 18,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#e2f3f6',
  },
  btn: {
    minHeight: 42,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignSelf: 'auto',
  },
});
