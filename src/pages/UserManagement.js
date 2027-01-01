import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../constants/theme';
import dashboardStyles from '../styles/dashboardStyles';
import usePermissions from '../permissions/usePermissions';
import useUserTypes from '../hooks/useUserTypes';
import {
  activateUser,
  deactivateUser,
  deleteUser,
  resetUserPassword,
} from '../services/userService';
import ConfirmDialog from '../components/ConfirmDialog';
import ThemePopup from '../components/ThemePopup';
import RegisterUserScreen from '../components/RegisterUserScreen';
import UserList from '../components/user-management/UserList';
import UserDetails from '../components/user-management/UserDetails';
import UserForm from '../components/user-management/UserForm';
import TemporaryCredentialsModal from '../components/user-management/TemporaryCredentialsModal';
import AccessDeniedScreen from '../permissions/AccessDeniedScreen';

export default function UserManagement({
  session,
  onSessionUpdate,
  onBack,
  onUnauthorized,
  onPasswordChangeRequired,
  initialTab = 'register',
}) {
  const { can, refreshPermissions } = usePermissions();
  const canCreate = can('user_management', 'create_user');
  const canViewUsers = can('user_management', 'view_users');
  const canUpdate = can('user_management', 'update_user');
  const canActivate = can('user_management', 'activate_user');
  const canDeactivate = can('user_management', 'deactivate_user');
  const canDelete = can('user_management', 'delete_user');
  const canResetPassword = can('user_management', 'reset_user_password');

  const resolveInitialView = () => {
    if (initialTab === 'register' && canCreate) return 'register';
    if (canViewUsers) return 'list';
    if (canCreate) return 'register';
    return 'denied';
  };

  const [view, setView] = useState(resolveInitialView); // 'register' | 'list' | 'details' | 'edit' | 'denied'
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [returnTo, setReturnTo] = useState('list');
  const [listRefreshToken, setListRefreshToken] = useState(0);
  const [detailsRefreshToken, setDetailsRefreshToken] = useState(0);

  const [popupMessage, setPopupMessage] = useState('');
  const [pendingAction, setPendingAction] = useState(null);
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Temporary credentials for Reset Password — held strictly in memory until modal closes
  const [resetCredentials, setResetCredentials] = useState(null);
  const [resetSelfInvalidated, setResetSelfInvalidated] = useState(false);

  const {
    options: userTypeOptions,
    isLoading: isLoadingUserTypes,
    error: userTypesError,
    reload: reloadUserTypes,
  } = useUserTypes({
    session,
    onSessionUpdate,
    onUnauthorized,
    onPasswordChangeRequired,
    enabled: canViewUsers || canUpdate,
  });

  useEffect(() => {
    return () => {
      setResetCredentials(null);
    };
  }, []);

  useEffect(() => {
    if (view === 'register' && !canCreate) {
      setView(canViewUsers ? 'list' : 'denied');
    } else if ((view === 'list' || view === 'details') && !canViewUsers) {
      setView(canCreate ? 'register' : 'denied');
    } else if (view === 'edit' && !canUpdate) {
      setView(canViewUsers ? 'list' : canCreate ? 'register' : 'denied');
    }
  }, [canCreate, canUpdate, canViewUsers, view]);

  if (view === 'denied' || (!canCreate && !canViewUsers)) {
    return (
      <AccessDeniedScreen
        title="Access Denied"
        message="You do not have permission to access User Management."
        onBack={onBack}
        backLabel="Back to Dashboard"
        onRetry={() => refreshPermissions()}
      />
    );
  }

  const bumpListRefresh = () => setListRefreshToken((prev) => prev + 1);
  const bumpDetailsRefresh = () => setDetailsRefreshToken((prev) => prev + 1);

  const openActivate = (user) => {
    if (!canActivate) return;
    setPendingAction({
      type: 'activate',
      user,
      title: 'Activate User?',
      message: `Are you sure you want to activate account "${user.username}"?`,
      confirmLabel: 'Activate',
      destructive: false,
    });
  };

  const openDeactivate = (user) => {
    if (!canDeactivate) return;
    setPendingAction({
      type: 'deactivate',
      user,
      title: 'Deactivate User?',
      message: `Are you sure you want to deactivate account "${user.username}"? The user will no longer be able to access the application.`,
      confirmLabel: 'Deactivate',
      destructive: true,
    });
  };

  const openDelete = (user) => {
    if (!canDelete) return;
    setPendingAction({
      type: 'delete',
      user,
      title: 'Delete User?',
      message: `Are you sure you want to delete user "${user.username}"? This action may be permanent.`,
      confirmLabel: 'Delete User',
      destructive: true,
    });
  };

  const openResetPassword = (user) => {
    if (!canResetPassword) return;
    setPendingAction({
      type: 'reset-password',
      user,
      title: 'Reset User Password?',
      message: `Are you sure you want to reset the password for "${user.username}"? Their current sessions will be invalidated and they will need to set a new password at their next login.`,
      confirmLabel: 'Reset Password',
      destructive: true,
    });
  };

  const handleActionError = (error) => {
    if (error?.status === 401 && onUnauthorized) {
      onUnauthorized();
      return;
    }
    if (error?.status === 403) {
      const msg = String(error?.message || '').toLowerCase();
      if (msg.includes('password change is required') && onPasswordChangeRequired) {
        onPasswordChangeRequired(error);
        return;
      }
      refreshPermissions();
    }
    setPopupMessage(error?.message || 'Unable to complete the requested action.');
  };

  const confirmAction = async () => {
    if (!pendingAction || isActionLoading) return;
    const { type, user } = pendingAction;
    setIsActionLoading(true);

    try {
      if (type === 'activate') {
        const res = await activateUser(session, user.id, onSessionUpdate);
        setPendingAction(null);
        setPopupMessage(res?.message || 'User activated successfully.');
        bumpListRefresh();
        if (selectedUserId === user.id) bumpDetailsRefresh();
      } else if (type === 'deactivate') {
        const res = await deactivateUser(session, user.id, onSessionUpdate);
        setPendingAction(null);
        setPopupMessage(res?.message || 'User deactivated successfully.');
        bumpListRefresh();
        if (selectedUserId === user.id) bumpDetailsRefresh();
      } else if (type === 'delete') {
        const res = await deleteUser(session, user.id, onSessionUpdate);
        setPendingAction(null);
        setPopupMessage(res?.message || 'User deleted successfully.');
        bumpListRefresh();
        if (view === 'details' && selectedUserId === user.id) {
          setView(canViewUsers ? 'list' : 'register');
          setSelectedUserId(null);
        }
      } else if (type === 'reset-password') {
        const res = await resetUserPassword(session, user.id, onSessionUpdate);
        setPendingAction(null);
        const isSelf = Number(user.id) === Number(session?.user?.id);
        setResetSelfInvalidated(isSelf);
        setResetCredentials({
          username: res?.user?.username || user.username,
          temporary_password:
            typeof res?.temporary_password === 'string' ? res.temporary_password : '',
        });
        bumpListRefresh();
        if (selectedUserId === user.id) bumpDetailsRefresh();
      }
    } catch (error) {
      setPendingAction(null);
      handleActionError(error);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleCloseResetModal = () => {
    const shouldLogout = resetSelfInvalidated;
    setResetCredentials(null);
    setResetSelfInvalidated(false);
    if (shouldLogout && onUnauthorized) {
      onUnauthorized();
    }
  };

  const headerTitle =
    view === 'register' && !canViewUsers
      ? 'Register User'
      : view === 'details'
        ? 'User Details'
        : view === 'edit'
          ? 'Edit User'
          : 'User Management';

  const handleBack = () => {
    if (view === 'details') {
      setView('list');
      return;
    }
    if (view === 'edit') {
      setView(returnTo === 'details' && canViewUsers ? 'details' : 'list');
      return;
    }
    setResetCredentials(null);
    onBack();
  };

  return (
    <View style={dashboardStyles.screen}>
      <View style={dashboardStyles.screenHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={handleBack}
          style={dashboardStyles.backButton}
        >
          <Feather name="arrow-left" size={22} color={theme.colors.primaryDark} />
        </Pressable>
        <Text style={dashboardStyles.screenTitle}>{headerTitle}</Text>
      </View>

      {canCreate && canViewUsers && (view === 'register' || view === 'list') ? (
        <View style={styles.tabBar}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setView('register')}
            style={[styles.tab, view === 'register' && styles.tabActive]}
          >
            <Feather
              name="user-plus"
              size={16}
              color={view === 'register' ? '#fff' : theme.colors.primaryDark}
            />
            <Text style={[styles.tabText, view === 'register' && styles.tabTextActive]}>
              Register User
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setView('list')}
            style={[styles.tab, view === 'list' && styles.tabActive]}
          >
            <Feather
              name="users"
              size={16}
              color={view === 'list' ? '#fff' : theme.colors.primaryDark}
            />
            <Text style={[styles.tabText, view === 'list' && styles.tabTextActive]}>
              Manage Users
            </Text>
          </Pressable>
        </View>
      ) : null}

      {view === 'register' ? (
        <RegisterUserScreen
          embedded
          session={session}
          onSessionUpdate={onSessionUpdate}
          onBack={onBack}
          onUnauthorized={onUnauthorized}
          onPasswordChangeRequired={onPasswordChangeRequired}
          onUserCreated={() => {
            if (canViewUsers) bumpListRefresh();
          }}
        />
      ) : view === 'list' ? (
        <UserList
          session={session}
          onSessionUpdate={onSessionUpdate}
          onUnauthorized={onUnauthorized}
          onPasswordChangeRequired={onPasswordChangeRequired}
          userTypeOptions={userTypeOptions}
          isLoadingUserTypes={isLoadingUserTypes}
          userTypesError={userTypesError}
          onRetryUserTypes={reloadUserTypes}
          refreshToken={listRefreshToken}
          onView={(id) => {
            setSelectedUserId(id);
            setView('details');
          }}
          onEdit={(id) => {
            setSelectedUserId(id);
            setReturnTo('list');
            setView('edit');
          }}
          onActivate={openActivate}
          onDeactivate={openDeactivate}
          onResetPassword={openResetPassword}
          onDelete={openDelete}
        />
      ) : view === 'details' ? (
        <UserDetails
          session={session}
          onSessionUpdate={onSessionUpdate}
          onUnauthorized={onUnauthorized}
          onPasswordChangeRequired={onPasswordChangeRequired}
          userId={selectedUserId}
          userTypeOptions={userTypeOptions}
          refreshToken={detailsRefreshToken}
          onBack={() => setView('list')}
          onEdit={(id) => {
            setSelectedUserId(id);
            setReturnTo('details');
            setView('edit');
          }}
          onActivate={openActivate}
          onDeactivate={openDeactivate}
          onResetPassword={openResetPassword}
          onDelete={openDelete}
        />
      ) : (
        <UserForm
          session={session}
          onSessionUpdate={onSessionUpdate}
          onUnauthorized={onUnauthorized}
          onPasswordChangeRequired={onPasswordChangeRequired}
          userId={selectedUserId}
          userTypeOptions={userTypeOptions}
          isLoadingUserTypes={isLoadingUserTypes}
          userTypesError={userTypesError}
          onRetryUserTypes={reloadUserTypes}
          onCancel={() =>
            setView(returnTo === 'details' && canViewUsers ? 'details' : 'list')
          }
          onSaved={(_result, message) => {
            setPopupMessage(message);
            bumpListRefresh();
            bumpDetailsRefresh();
            setView(returnTo === 'details' && canViewUsers ? 'details' : 'list');
          }}
        />
      )}

      <ConfirmDialog
        visible={Boolean(pendingAction)}
        title={pendingAction?.title}
        message={pendingAction?.message}
        confirmLabel={pendingAction?.confirmLabel}
        destructive={pendingAction?.destructive}
        isLoading={isActionLoading}
        onCancel={() => setPendingAction(null)}
        onConfirm={confirmAction}
      />

      <TemporaryCredentialsModal
        visible={Boolean(resetCredentials)}
        title="Password Reset Successfully"
        warningMessage="The user must use this temporary password to log in and set a new password. Share these credentials securely."
        credentials={resetCredentials}
        onClose={handleCloseResetModal}
      />

      <ThemePopup
        visible={Boolean(popupMessage)}
        message={popupMessage}
        onDismiss={() => setPopupMessage('')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
    padding: 5,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  tab: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 9,
  },
  tabActive: {
    backgroundColor: theme.colors.primary,
  },
  tabText: {
    color: theme.colors.primaryDark,
    fontFamily: 'Montserrat',
    fontSize: 13,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#fff',
  },
});
