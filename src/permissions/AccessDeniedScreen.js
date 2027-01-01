import React from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../constants/theme';
import dashboardStyles from '../styles/dashboardStyles';
import AppButton from '../components/AppButton';

export default function AccessDeniedScreen({
  title = 'Access Denied',
  message = 'You do not have permission to view this page.',
  onBack,
  backLabel = 'Go Back',
  onRetry,
  retryLabel = 'Refresh Permissions',
  isRetrying = false,
  onLogout,
}) {
  return (
    <View style={dashboardStyles.screen}>
      <View
        style={{
          width: '100%',
          maxWidth: 520,
          alignSelf: 'center',
          alignItems: 'center',
          marginTop: 40,
          padding: 28,
          borderRadius: 18,
          backgroundColor: theme.colors.surface,
          borderWidth: 1,
          borderColor: theme.colors.border,
          gap: 14,
        }}
      >
        <View
          style={{
            width: 68,
            height: 68,
            borderRadius: 34,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#fde8ea',
          }}
        >
          <Feather name="shield-off" size={32} color="#b52e3b" />
        </View>
        <Text
          style={{
            color: theme.colors.primaryDark,
            fontFamily: 'LeagueSpartan',
            fontSize: 24,
            fontWeight: '700',
            textAlign: 'center',
          }}
        >
          {title}
        </Text>
        <Text
          accessibilityRole="alert"
          style={{
            color: theme.colors.textMuted,
            fontFamily: 'Montserrat',
            fontSize: 14,
            lineHeight: 21,
            textAlign: 'center',
          }}
        >
          {message}
        </Text>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 10,
            marginTop: 8,
          }}
        >
          {onBack ? (
            <AppButton
              label={backLabel}
              icon="arrow-left"
              variant="outline"
              onPress={onBack}
              style={{ alignSelf: 'auto' }}
            />
          ) : null}
          {onRetry ? (
            <AppButton
              label={retryLabel}
              icon="refresh-cw"
              onPress={onRetry}
              loading={isRetrying}
              style={{ alignSelf: 'auto' }}
            />
          ) : null}
          {onLogout ? (
            <AppButton
              label="Logout"
              icon="log-out"
              variant="danger"
              onPress={onLogout}
              style={{ alignSelf: 'auto' }}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}

