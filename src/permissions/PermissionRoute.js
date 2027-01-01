import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import theme from '../constants/theme';
import dashboardStyles from '../styles/dashboardStyles';
import usePermissions from './usePermissions';
import AccessDeniedScreen from './AccessDeniedScreen';

export default function PermissionRoute({
  module: moduleCode,
  action: actionCode,
  onBack,
  backLabel = 'Back to Dashboard',
  onLogout,
  children,
}) {
  const {
    can,
    permissions,
    isPermissionsLoading,
    permissionsLoaded,
    permissionsError,
    refreshPermissions,
  } = usePermissions();

  if (isPermissionsLoading || (!permissionsLoaded && !permissionsError)) {
    return (
      <View style={dashboardStyles.profileState}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={dashboardStyles.profileStateText}>Loading permissions…</Text>
      </View>
    );
  }

  if (permissionsError || !permissions) {
    return (
      <AccessDeniedScreen
        title="Unable to Verify Access"
        message={
          permissionsError ||
          'Permissions could not be loaded. Protected screens are disabled until permissions are verified.'
        }
        onRetry={() => refreshPermissions()}
        onBack={onBack}
        backLabel={backLabel}
        onLogout={onLogout}
      />
    );
  }

  if (!can(moduleCode, actionCode)) {
    return (
      <AccessDeniedScreen
        title="Access Denied"
        message={`You do not have permission to access this screen (${moduleCode}.${actionCode}).`}
        onBack={onBack}
        backLabel={backLabel}
        onRetry={() => refreshPermissions()}
        onLogout={onLogout}
      />
    );
  }

  return children;
}

