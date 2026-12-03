import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../constants/theme';
import dashboardStyles from '../styles/dashboardStyles';

export default function AppButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  loading = false,
  accessibilityLabel,
  style,
}) {
  const variantStyle =
    variant === 'danger'
      ? dashboardStyles.appButtonDanger
      : variant === 'outline'
        ? dashboardStyles.appButtonOutline
        : dashboardStyles.appButtonPrimary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        dashboardStyles.appButton,
        variantStyle,
        (disabled || loading) && dashboardStyles.actionDisabled,
        pressed && !disabled && !loading && dashboardStyles.appButtonPressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'outline' ? theme.colors.primaryDark : '#fff'}
        />
      ) : (
        <View style={dashboardStyles.appButtonContent}>
          {icon ? (
            <Feather
              name={icon}
              size={17}
              color={variant === 'outline' ? theme.colors.primaryDark : '#fff'}
            />
          ) : null}
          <Text
            numberOfLines={2}
            style={[
              dashboardStyles.appButtonText,
              variant === 'outline' && dashboardStyles.appButtonTextOutline,
              variant === 'danger' && dashboardStyles.appButtonTextDanger,
            ]}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
