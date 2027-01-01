import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import theme from '../../constants/theme';
import dashboardStyles from '../../styles/dashboardStyles';
import usePermissions from '../../permissions/usePermissions';
import { getUserById, updateUser } from '../../services/userService';
import AppButton from '../AppButton';
import UserTypeDropdown from './UserTypeDropdown';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function UserForm({
  session,
  onSessionUpdate,
  onUnauthorized,
  onPasswordChangeRequired,
  userId,
  userTypeOptions = [],
  isLoadingUserTypes = false,
  userTypesError = '',
  onRetryUserTypes,
  onCancel,
  onSaved,
}) {
  const { can, refreshPermissions } = usePermissions();

  const [original, setOriginal] = useState(null);
  const [form, setForm] = useState({ email: '', phone_number: '', user_type: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    setFormError('');

    getUserById(session, userId, onSessionUpdate)
      .then((data) => {
        if (!mounted) return;
        setOriginal(data);
        setForm({
          email: data?.email || '',
          phone_number: data?.phone_number || '',
          user_type: data?.user_type || '',
        });
      })
      .catch((err) => {
        if (!mounted) return;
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
        setFormError(err?.message || 'Unable to load user.');
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [userId]);

  const updateField = (key, value) => {
    const nextValue =
      key === 'phone_number' ? value.replace(/[^0-9]/g, '').slice(0, 10) : value;
    setForm((prev) => ({ ...prev, [key]: nextValue }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setFormError('');
  };

  const handleSubmit = async () => {
    if (isSubmitting || !original || isLoadingUserTypes || Boolean(userTypesError)) return;

    if (!can('user_management', 'update_user')) {
      setFormError('You do not have permission to update users.');
      return;
    }

    const email = form.email.trim();
    const phone = form.phone_number.trim();
    const nextErrors = {};

    if (!email) nextErrors.email = 'Enter an email address.';
    else if (!EMAIL_REGEX.test(email)) nextErrors.email = 'Enter a valid email address.';

    if (!phone) nextErrors.phone_number = 'Enter a phone number.';
    else if (!/^\d{10}$/.test(phone)) nextErrors.phone_number = 'Phone number must contain exactly 10 digits.';

    if (!form.user_type) nextErrors.user_type = 'Select a user type.';

    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    // Submit ONLY changed fields
    const payload = {};
    if (email !== (original.email || '')) payload.email = email;
    if (phone !== (original.phone_number || '')) payload.phone_number = phone;
    if (form.user_type !== (original.user_type || '')) payload.user_type = form.user_type;

    if (Object.keys(payload).length === 0) {
      setFormError('No changes were made.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await updateUser(session, userId, payload, onSessionUpdate);

      // Refresh current user's permissions if they edited their own account / user type
      if (Number(userId) === Number(session?.user?.id) && payload.user_type) {
        await refreshPermissions(session);
      }

      if (onSaved) onSaved(result, result?.message || 'User updated successfully.');
    } catch (error) {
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
        setFormError(error.message || 'You do not have permission to perform this action.');
        refreshPermissions();
        return;
      }

      if (error?.status === 400 && error?.payload && typeof error.payload === 'object') {
        const fieldErrors = {};
        const generalErrors = [];
        Object.entries(error.payload).forEach(([key, value]) => {
          const message = Array.isArray(value) ? value.join(' ') : String(value);
          if (key === 'email' || key === 'phone_number' || key === 'user_type') {
            fieldErrors[key] = message;
          } else {
            generalErrors.push(message);
          }
        });
        setErrors(fieldErrors);
        setFormError(
          generalErrors.join(' ') ||
            (Object.keys(fieldErrors).length ? '' : 'Please correct the highlighted errors.'),
        );
      } else {
        setFormError(error?.message || 'Unable to update user.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <View style={dashboardStyles.profileState}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={dashboardStyles.profileStateText}>Loading user…</Text>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={dashboardStyles.formSectionTitle}>Edit User</Text>

      {formError ? (
        <Text accessibilityRole="alert" style={dashboardStyles.formError}>
          {formError}
        </Text>
      ) : null}

      <View style={styles.fieldGroup}>
        <Text style={dashboardStyles.fieldLabel}>Username (Read Only)</Text>
        <View style={styles.readOnlyInput}>
          <Text style={styles.readOnlyText}>{original?.username || '-'}</Text>
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={dashboardStyles.fieldLabel}>
          Email <Text style={dashboardStyles.requiredMark}>*</Text>
        </Text>
        <TextInput
          value={form.email}
          editable={!isSubmitting}
          onChangeText={(value) => updateField('email', value)}
          placeholder="user@example.com"
          placeholderTextColor="#94a8b5"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Email"
          style={[
            dashboardStyles.customerInput,
            errors.email ? dashboardStyles.customerInputError : null,
          ]}
        />
        {errors.email ? <Text style={dashboardStyles.fieldError}>{errors.email}</Text> : null}
      </View>

      <View style={styles.fieldGroup}>
        <Text style={dashboardStyles.fieldLabel}>
          Phone Number <Text style={dashboardStyles.requiredMark}>*</Text>
        </Text>
        <TextInput
          value={form.phone_number}
          editable={!isSubmitting}
          onChangeText={(value) => updateField('phone_number', value)}
          placeholder="10-digit phone number"
          placeholderTextColor="#94a8b5"
          keyboardType="numeric"
          maxLength={10}
          accessibilityLabel="Phone Number"
          style={[
            dashboardStyles.customerInput,
            errors.phone_number ? dashboardStyles.customerInputError : null,
          ]}
        />
        {errors.phone_number ? (
          <Text style={dashboardStyles.fieldError}>{errors.phone_number}</Text>
        ) : null}
      </View>

      <View style={[styles.fieldGroup, { zIndex: 30 }]}>
        <UserTypeDropdown
          label="User Type"
          options={userTypeOptions}
          value={form.user_type}
          onChange={(value) => updateField('user_type', value)}
          loading={isLoadingUserTypes}
          loadError={userTypesError}
          onRetry={onRetryUserTypes}
          error={errors.user_type}
          required
          disabled={isSubmitting}
        />
      </View>

      <View style={[dashboardStyles.formActions, { marginTop: 12, marginBottom: 0 }]}>
        <AppButton label="Cancel" variant="outline" disabled={isSubmitting} onPress={onCancel} />
        <AppButton
          label="Save Changes"
          icon="save"
          loading={isSubmitting}
          disabled={isSubmitting || isLoadingUserTypes || Boolean(userTypesError)}
          onPress={handleSubmit}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    padding: 22,
    borderRadius: 18,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  fieldGroup: {
    marginBottom: 16,
  },
  readOnlyInput: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#dce8ee',
    borderRadius: 9,
    paddingHorizontal: 12,
    justifyContent: 'center',
    backgroundColor: '#f3f8fa',
  },
  readOnlyText: {
    color: theme.colors.textMuted,
    fontFamily: 'Montserrat',
    fontSize: 14,
    fontWeight: '600',
  },
});
