import React from 'react';
import { Text } from 'react-native';
import dashboardStyles from '../../styles/dashboardStyles';

export function UserAccountStatusBadge({ isActive }) {
  return (
    <Text
      style={[
        dashboardStyles.statusBadge,
        isActive ? dashboardStyles.statusActive : dashboardStyles.statusInactive,
      ]}
    >
      {isActive ? 'Active' : 'Inactive'}
    </Text>
  );
}

export function PasswordSetupStatusBadge({ mustChangePassword }) {
  const isPending = mustChangePassword === true;
  return (
    <Text
      style={[
        dashboardStyles.statusBadge,
        isPending
          ? { color: '#8a5a12', backgroundColor: '#fff1d6' }
          : { color: '#075b78', backgroundColor: '#dcf3f9' },
      ]}
    >
      {isPending ? 'Password Setup Pending' : 'Password Setup Completed'}
    </Text>
  );
}

export function formatUserTypeName(code, userTypes = []) {
  if (!code) return '-';
  const match = userTypes.find((item) => item.value === code);
  if (match) return match.label;
  return String(code);
}
