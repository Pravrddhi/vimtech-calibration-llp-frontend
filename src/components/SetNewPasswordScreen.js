import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../constants/theme';
import dashboardStyles from '../styles/dashboardStyles';
import { changePasswordFirstLogin } from '../services/auth';
import AppButton from './AppButton';

export default function SetNewPasswordScreen({
  session,
  onPasswordChanged,
  onUnauthorized,
  onLogout,
  isLoggingOut = false,
}) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (isSubmitting) return;

    const nextErrors = {};
    if (!newPassword) {
      nextErrors.new_password = 'Enter a new password.';
    }
    if (!confirmPassword) {
      nextErrors.confirm_password = 'Confirm your new password.';
    } else if (newPassword && newPassword !== confirmPassword) {
      nextErrors.confirm_password = 'Passwords do not match.';
    }

    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const result = await changePasswordFirstLogin(session, {
        new_password: newPassword,
        confirm_password: confirmPassword,
      });

      setNewPassword('');
      setConfirmPassword('');
      setErrors({});
      setFormError('');
      await onPasswordChanged(result);
    } catch (error) {
      if (error?.status === 401) {
        setFormError(error.message || 'Your session has expired. Please log in again.');
        if (onUnauthorized) onUnauthorized();
        return;
      }

      if (error?.status === 400 && error?.payload && typeof error.payload === 'object') {
        const fieldErrors = {};
        const generalErrors = [];
        Object.entries(error.payload).forEach(([key, value]) => {
          const message = Array.isArray(value) ? value.join(' ') : String(value);
          if (key === 'new_password' || key === 'confirm_password') {
            fieldErrors[key] = message;
          } else {
            generalErrors.push(message);
          }
        });
        setErrors(fieldErrors);
        setFormError(
          generalErrors.join(' ') ||
            (Object.keys(fieldErrors).length ? '' : 'Please correct the password errors.'),
        );
      } else {
        setFormError(error?.message || 'Unable to update password. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={dashboardStyles.screen}>
      <View style={localStyles.card}>
        <View style={localStyles.iconCircle}>
          <Feather name="lock" size={28} color={theme.colors.primary} />
        </View>
        <Text style={localStyles.heading}>Set Your New Password</Text>
        <Text style={localStyles.subtitle}>
          For security, you must replace your temporary password before accessing the system.
        </Text>

        {session?.user?.username ? (
          <View style={localStyles.accountBadge}>
            <Feather name="user" size={14} color={theme.colors.primaryDark} />
            <Text style={localStyles.accountBadgeText}>
              Account: {session.user.username}
            </Text>
          </View>
        ) : null}

        {formError ? (
          <Text accessibilityRole="alert" style={dashboardStyles.formError}>
            {formError}
          </Text>
        ) : null}

        <View style={localStyles.fieldGroup}>
          <Text style={dashboardStyles.fieldLabel}>
            New Password <Text style={dashboardStyles.requiredMark}>*</Text>
          </Text>
          <View
            style={[
              localStyles.passwordRow,
              errors.new_password ? dashboardStyles.customerInputError : null,
            ]}
          >
            <TextInput
              value={newPassword}
              editable={!isSubmitting}
              onChangeText={(value) => {
                setNewPassword(value);
                setErrors((prev) => ({ ...prev, new_password: undefined }));
                setFormError('');
              }}
              placeholder="Enter new password"
              placeholderTextColor="#94a8b5"
              secureTextEntry={!showNewPassword}
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel="New Password"
              style={localStyles.passwordInput}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showNewPassword ? 'Hide new password' : 'Show new password'}
              onPress={() => setShowNewPassword((prev) => !prev)}
              style={localStyles.eyeButton}
            >
              <Feather
                name={showNewPassword ? 'eye-off' : 'eye'}
                size={20}
                color={theme.colors.primaryDark}
              />
            </Pressable>
          </View>
          {errors.new_password ? (
            <Text style={dashboardStyles.fieldError}>{errors.new_password}</Text>
          ) : null}
        </View>

        <View style={localStyles.fieldGroup}>
          <Text style={dashboardStyles.fieldLabel}>
            Confirm New Password <Text style={dashboardStyles.requiredMark}>*</Text>
          </Text>
          <View
            style={[
              localStyles.passwordRow,
              errors.confirm_password ? dashboardStyles.customerInputError : null,
            ]}
          >
            <TextInput
              value={confirmPassword}
              editable={!isSubmitting}
              onChangeText={(value) => {
                setConfirmPassword(value);
                setErrors((prev) => ({ ...prev, confirm_password: undefined }));
                setFormError('');
              }}
              placeholder="Re-enter new password"
              placeholderTextColor="#94a8b5"
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel="Confirm New Password"
              onSubmitEditing={handleSubmit}
              style={localStyles.passwordInput}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
              }
              onPress={() => setShowConfirmPassword((prev) => !prev)}
              style={localStyles.eyeButton}
            >
              <Feather
                name={showConfirmPassword ? 'eye-off' : 'eye'}
                size={20}
                color={theme.colors.primaryDark}
              />
            </Pressable>
          </View>
          {errors.confirm_password ? (
            <Text style={dashboardStyles.fieldError}>{errors.confirm_password}</Text>
          ) : null}
        </View>

        <View style={localStyles.actions}>
          <AppButton
            label="Save Password"
            icon="check"
            loading={isSubmitting}
            disabled={isSubmitting || isLoggingOut}
            onPress={handleSubmit}
            style={localStyles.saveButton}
          />
          {onLogout ? (
            <AppButton
              label="Logout"
              icon="log-out"
              variant="outline"
              disabled={isSubmitting || isLoggingOut}
              onPress={onLogout}
              style={localStyles.logoutButton}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}

const localStyles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
    marginTop: 28,
    padding: 26,
    borderRadius: 18,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    shadowColor: theme.colors.primaryDark,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  iconCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceTint,
    marginBottom: 14,
  },
  heading: {
    color: theme.colors.primaryDark,
    fontFamily: 'LeagueSpartan',
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontFamily: 'Montserrat',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 14,
  },
  accountBadge: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: theme.colors.surfaceTint,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 18,
  },
  accountBadgeText: {
    color: theme.colors.primaryDark,
    fontFamily: 'Montserrat',
    fontSize: 12,
    fontWeight: '700',
  },
  fieldGroup: {
    marginBottom: 16,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#d7e0e6',
    borderRadius: 9,
    paddingLeft: 12,
    paddingRight: 4,
    backgroundColor: '#fff',
  },
  passwordInput: {
    flex: 1,
    minHeight: 44,
    color: theme.colors.text,
    fontFamily: 'Montserrat',
    fontSize: 14,
    outlineStyle: 'none',
  },
  eyeButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  actions: {
    gap: 10,
    marginTop: 6,
  },
  saveButton: {
    width: '100%',
    alignSelf: 'stretch',
  },
  logoutButton: {
    width: '100%',
    alignSelf: 'stretch',
  },
});
