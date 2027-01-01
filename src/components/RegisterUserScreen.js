import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../constants/theme';
import dashboardStyles from '../styles/dashboardStyles';
import usePermissions from '../permissions/usePermissions';
import useUserTypes from '../hooks/useUserTypes';
import { checkUsernameAvailability, createUser } from '../services/userService';
import AppButton from './AppButton';
import TemporaryCredentialsModal from './user-management/TemporaryCredentialsModal';
import UserTypeDropdown from './user-management/UserTypeDropdown';

const EMPTY_FORM = {
  username: '',
  email: '',
  phone_number: '',
  user_type: '',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateForm(form) {
  const errors = {};
  const username = form.username.trim();
  const email = form.email.trim();
  const phone = form.phone_number.trim();

  if (!username) {
    errors.username = 'Enter a username.';
  }

  if (!email) {
    errors.email = 'Enter an email address.';
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!phone) {
    errors.phone_number = 'Enter a phone number.';
  } else if (!/^\d{10}$/.test(phone)) {
    errors.phone_number = 'Phone number must contain exactly 10 digits.';
  }

  if (!form.user_type) {
    errors.user_type = 'Select a user type.';
  }

  return errors;
}

export default function RegisterUserScreen({
  session,
  onSessionUpdate,
  onBack,
  onUnauthorized,
  onPasswordChangeRequired,
  onUserCreated,
  embedded = false,
}) {
  const { width } = useWindowDimensions();
  const { can, refreshPermissions } = usePermissions();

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
    enabled: true,
  });

  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [availability, setAvailability] = useState({ status: 'idle', message: '' });
  const availabilityReqRef = useRef(0);
  const debounceTimerRef = useRef(null);

  // Kept strictly in temporary component memory — cleared on close or unmount
  const [createdCredentials, setCreatedCredentials] = useState(null);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      availabilityReqRef.current += 1;
      setCreatedCredentials(null);
    };
  }, []);

  useEffect(() => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    const trimmed = form.username.trim();
    if (!trimmed || !can('user_management', 'create_user')) {
      setAvailability({ status: 'idle', message: '' });
      return;
    }

    setAvailability({ status: 'checking', message: 'Checking username availability…' });

    debounceTimerRef.current = setTimeout(async () => {
      const requestId = availabilityReqRef.current + 1;
      availabilityReqRef.current = requestId;

      try {
        const result = await checkUsernameAvailability(session, trimmed, onSessionUpdate);
        if (availabilityReqRef.current !== requestId) return;

        if (result?.available === true) {
          setAvailability({ status: 'available', message: 'Username is available.' });
          setErrors((prev) => ({
            ...prev,
            username:
              prev.username === 'This username is already taken.' ? undefined : prev.username,
          }));
        } else if (result?.available === false) {
          setAvailability({ status: 'unavailable', message: 'This username is already taken.' });
          setErrors((prev) => ({
            ...prev,
            username: prev.username || 'This username is already taken.',
          }));
        } else {
          setAvailability({ status: 'idle', message: '' });
        }
      } catch (error) {
        if (availabilityReqRef.current !== requestId) return;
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
        setAvailability({ status: 'idle', message: '' });
      }
    }, 350);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [form.username]);

  const updateField = (key, value) => {
    const nextValue =
      key === 'phone_number' ? value.replace(/[^0-9]/g, '').slice(0, 10) : value;
    setForm((prev) => ({ ...prev, [key]: nextValue }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setFormError('');
  };

  const handleCloseCredentials = () => {
    // Clear temporary password from memory immediately and reset form
    setCreatedCredentials(null);
    setForm({ ...EMPTY_FORM });
    setErrors({});
    setFormError('');
    setAvailability({ status: 'idle', message: '' });
    if (onUserCreated) onUserCreated();
  };

  const handleSubmit = async () => {
    if (isSubmitting || isLoadingUserTypes || Boolean(userTypesError)) return;

    if (!can('user_management', 'create_user')) {
      setFormError('You do not have permission to create users.');
      return;
    }

    const nextErrors = validateForm(form);
    if (!nextErrors.username && availability.status === 'unavailable') {
      nextErrors.username = 'This username is already taken.';
    }

    setErrors(nextErrors);
    setFormError('');

    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const result = await createUser(
        session,
        {
          username: form.username.trim(),
          email: form.email.trim(),
          phone_number: form.phone_number.trim(),
          user_type: form.user_type,
        },
        onSessionUpdate,
      );

      const userTypeCode = result?.user?.user_type || form.user_type;
      const typeMatch = userTypeOptions.find((opt) => opt.value === userTypeCode);

      setCreatedCredentials({
        username: result?.user?.username || form.username.trim(),
        email: result?.user?.email || form.email.trim(),
        phone_number: result?.user?.phone_number || form.phone_number.trim(),
        user_type_label: typeMatch ? typeMatch.label : userTypeCode,
        temporary_password:
          typeof result?.temporary_password === 'string' ? result.temporary_password : '',
      });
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
          if (key in EMPTY_FORM) fieldErrors[key] = message;
          else generalErrors.push(message);
        });
        setErrors(fieldErrors);
        setFormError(
          generalErrors.join(' ') ||
            (Object.keys(fieldErrors).length ? '' : 'Please correct the highlighted errors.'),
        );
      } else {
        setFormError(error?.message || 'Unable to register user. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const formContent = (
    <View
      style={[
        localStyles.formCard,
        width < 700 && dashboardStyles.customerFormCompact,
      ]}
    >
      <Text style={dashboardStyles.formSectionTitle}>New User Account</Text>
      <Text style={localStyles.helperText}>
        Enter the user&apos;s username, email, 10-digit phone number, and user type. A secure temporary password will be generated automatically by the backend.
      </Text>

      {formError ? (
        <Text accessibilityRole="alert" style={dashboardStyles.formError}>
          {formError}
        </Text>
      ) : null}

      <View style={localStyles.fieldGroup}>
        <Text style={dashboardStyles.fieldLabel}>
          Username <Text style={dashboardStyles.requiredMark}>*</Text>
        </Text>
        <TextInput
          value={form.username}
          editable={!isSubmitting}
          onChangeText={(value) => updateField('username', value)}
          placeholder="Enter username"
          placeholderTextColor="#94a8b5"
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Username"
          style={[
            dashboardStyles.customerInput,
            errors.username ? dashboardStyles.customerInputError : null,
          ]}
        />
        {availability.status === 'checking' ? (
          <View style={localStyles.availabilityRow}>
            <ActivityIndicator size="small" color={theme.colors.primary} />
            <Text style={localStyles.availabilityChecking}>{availability.message}</Text>
          </View>
        ) : errors.username ? (
          <Text style={dashboardStyles.fieldError}>{errors.username}</Text>
        ) : availability.status === 'available' ? (
          <Text style={localStyles.availabilityOk}>{availability.message}</Text>
        ) : null}
      </View>

      <View style={localStyles.fieldGroup}>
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

      <View style={localStyles.fieldGroup}>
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

      <View style={[localStyles.fieldGroup, { zIndex: 30 }]}>
        <UserTypeDropdown
          label="User Type"
          options={userTypeOptions}
          value={form.user_type}
          onChange={(value) => updateField('user_type', value)}
          loading={isLoadingUserTypes}
          loadError={userTypesError}
          onRetry={reloadUserTypes}
          error={errors.user_type}
          required
          disabled={isSubmitting}
        />
      </View>

      <View style={[dashboardStyles.formActions, { marginTop: 12, marginBottom: 0 }]}>
        <AppButton
          label="Cancel"
          variant="outline"
          disabled={isSubmitting}
          onPress={() => {
            setCreatedCredentials(null);
            onBack();
          }}
        />
        <AppButton
          label="Register User"
          icon="user-plus"
          loading={isSubmitting}
          disabled={isSubmitting || isLoadingUserTypes || Boolean(userTypesError)}
          onPress={handleSubmit}
        />
      </View>

      <TemporaryCredentialsModal
        visible={Boolean(createdCredentials)}
        title="User Created Successfully"
        warningMessage="Share these credentials securely with the new user. The temporary password will be displayed only once. The user must change it during their first login."
        credentials={createdCredentials}
        onClose={handleCloseCredentials}
      />
    </View>
  );

  if (embedded) {
    return formContent;
  }

  return (
    <View style={dashboardStyles.screen}>
      <View style={dashboardStyles.screenHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to dashboard"
          onPress={() => {
            setCreatedCredentials(null);
            onBack();
          }}
          style={dashboardStyles.backButton}
        >
          <Feather name="arrow-left" size={22} color={theme.colors.primaryDark} />
        </Pressable>
        <Text style={dashboardStyles.screenTitle}>Register User</Text>
      </View>
      {formContent}
    </View>
  );
}

const localStyles = StyleSheet.create({
  formCard: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    padding: 22,
    borderRadius: 18,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  helperText: {
    color: theme.colors.textMuted,
    fontFamily: 'Montserrat',
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 18,
  },
  fieldGroup: {
    marginBottom: 16,
  },
  availabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  availabilityChecking: {
    color: theme.colors.textMuted,
    fontFamily: 'Montserrat',
    fontSize: 12,
  },
  availabilityOk: {
    color: '#18794e',
    fontFamily: 'Montserrat',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 5,
  },
});
