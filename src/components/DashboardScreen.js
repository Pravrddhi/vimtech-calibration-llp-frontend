import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../constants/theme';
import dashboardStyles from '../styles/dashboardStyles';
import usePermissions from '../permissions/usePermissions';

const DASHBOARD_TILES = [
  {
    key: 'register-user',
    title: 'Register User',
    icon: 'user-plus',
    screen: 'register-user',
    module: 'user_management',
    action: 'create_user',
  },
  {
    key: 'customer-master',
    title: 'Customer Master',
    icon: 'briefcase',
    screen: 'customer-list',
    module: 'customer_master',
    action: 'view_customer',
  },
  {
    key: 'master-equipment',
    title: 'Master Equipment List',
    icon: 'settings',
    screen: 'equipment-list',
    module: 'master_equipment',
    action: 'view_equipment',
  },
  {
    key: 'work-orders',
    title: 'Work Order Management',
    icon: 'clipboard',
    screen: 'work-order-list',
    module: 'work_orders',
    action: 'view_work_order',
  },
  {
    key: 'profile',
    title: 'Profile',
    icon: 'user',
    screen: 'profile',
    module: 'user_management',
    action: 'view_profile',
  },
];

function DashboardTile({ tile, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPress(tile.screen)}
      style={({ pressed }) => [
        dashboardStyles.tile,
        pressed && dashboardStyles.tilePressed,
      ]}
    >
      <View style={dashboardStyles.tileIcon}>
        <Feather name={tile.icon} size={34} color={theme.colors.primary} />
      </View>
      <Text style={dashboardStyles.tileTitle}>{tile.title}</Text>
    </Pressable>
  );
}

export default function DashboardScreen({ user, onNavigate, onLogout, isLoggingOut }) {
  const { can, isPermissionsLoading, permissionsLoaded } = usePermissions();
  const canCreateUser = can('user_management', 'create_user');
  const canViewUsers = can('user_management', 'view_users');

  const visibleTiles =
    isPermissionsLoading || !permissionsLoaded
      ? []
      : DASHBOARD_TILES.map((tile) => {
          if (tile.key !== 'register-user') return tile;
          if (canCreateUser) return tile;
          if (canViewUsers) {
            return {
              ...tile,
              title: 'User Management',
              icon: 'users',
              screen: 'user-management',
            };
          }
          return null;
        })
          .filter(Boolean)
          .filter((tile) =>
            tile.key === 'register-user'
              ? canCreateUser || canViewUsers
              : can(tile.module, tile.action),
          );

  return (
    <View style={dashboardStyles.screen}>
      <View style={dashboardStyles.dashboardHeading}>
        <Text style={dashboardStyles.screenTitle}>Dashboard</Text>
        {user?.username ? (
          <Text style={dashboardStyles.welcome}>Welcome, {user.username}</Text>
        ) : null}
      </View>
      {visibleTiles.length > 0 ? (
        <View style={dashboardStyles.tileGrid}>
          {visibleTiles.map((tile) => (
            <DashboardTile key={tile.key} tile={tile} onPress={onNavigate} />
          ))}
        </View>
      ) : !isPermissionsLoading && permissionsLoaded ? (
        <View style={dashboardStyles.profileState}>
          <Text style={dashboardStyles.profileStateText}>
            No modules are currently enabled for your account.
          </Text>
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={onLogout}
        disabled={isLoggingOut}
        style={({ pressed }) => [
          dashboardStyles.logoutButton,
          pressed && dashboardStyles.tilePressed,
        ]}
      >
        {isLoggingOut ? (
          <ActivityIndicator color={theme.colors.primaryDark} />
        ) : (
          <>
            <Feather name="log-out" size={18} color={theme.colors.primaryDark} />
            <Text style={dashboardStyles.logoutText}>Logout</Text>
          </>
        )}
      </Pressable>
    </View>
  );
}
