import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../constants/theme';
import dashboardStyles from '../styles/dashboardStyles';
import { createCustomer, getCustomer, updateCustomer } from '../services/customer';
import ThemePopup from './ThemePopup';
import AppButton from './AppButton';
import usePermissions from '../permissions/usePermissions';

const FIELD_CONFIG = [
  {
    section: 'Customer Information',
    fields: [
      ['customer_identification', 'Customer Identification'],
      ['customer_name', 'Customer Name'],
    ],
  },
  {
    section: 'Address Information',
    fields: [
      ['address_line_1', 'Address (1st Line)'],
      ['address_line_2', 'Address (2nd Line)'],
      ['city', 'City'],
      ['pin_code', 'Pin Code'],
      ['state', 'State'],
      ['country', 'Country'],
    ],
  },
  {
    section: 'Tax Information',
    fields: [
      ['gst_number', 'GST No.'],
      ['state_code', 'State Code'],
    ],
  },
  {
    section: 'Contact Information',
    fields: [
      ['contact_person_name', 'Contact Person Name'],
      ['contact_number', 'Contact No.'],
      ['email', 'Email Id'],
    ],
  },
  {
    section: 'Purchase Order Information',
    fields: [['po_number', 'P.O. NO.']],
  },
];

const EMPTY_FORM = {
  customer_identification: '',
  customer_name: '',
  address_line_1: '',
  address_line_2: '',
  city: '',
  pin_code: '',
  state: '',
  country: '',
  gst_number: '',
  state_code: '',
  contact_person_name: '',
  contact_number: '',
  email: '',
  po_number: '',
};

const LIMITS = {
  customer_name: 255,
  address_line_1: 255,
  address_line_2: 255,
  city: 100,
  pin_code: 10,
  state: 100,
  country: 100,
  gst_number: 15,
  state_code: 2,
  contact_person_name: 150,
  contact_number: 10,
  po_number: 100,
};

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

function validate(form) {
  const errors = {};

  Object.entries(form).forEach(([key, value]) => {
    if (typeof value !== 'string' || value.trim() === '') {
      errors[key] = 'This field is required.';
    }
  });

  if (!errors.customer_name && form.customer_name.trim().length > 255) {
    errors.customer_name = 'Customer Name must be 255 characters or fewer.';
  }
  ['address_line_1', 'address_line_2'].forEach((key) => {
    if (!errors[key] && form[key].trim().length > 255) {
      errors[key] = 'Address must be 255 characters or fewer.';
    }
  });
  ['city', 'state', 'country'].forEach((key) => {
    if (!errors[key] && form[key].trim().length > 100) {
      errors[key] = 'This field must be 100 characters or fewer.';
    }
  });
  if (!errors.pin_code && form.pin_code.trim().length > 10) {
    errors.pin_code = 'Pin Code must be 10 characters or fewer.';
  }
  if (!errors.gst_number) {
    if (form.gst_number.length !== 15 || !GSTIN_REGEX.test(form.gst_number)) {
      errors.gst_number = 'Enter a valid 15-character Indian GSTIN.';
    }
  }
  if (!errors.state_code && form.state_code.trim().length > 2) {
    errors.state_code = 'State Code must be 2 characters or fewer.';
  }
  if (!errors.gst_number && !errors.state_code && form.gst_number.slice(0, 2) !== form.state_code) {
    errors.state_code = 'State Code must match the first two GSTIN characters.';
  }
  if (!errors.contact_person_name && form.contact_person_name.trim().length > 150) {
    errors.contact_person_name = 'Contact Person Name must be 150 characters or fewer.';
  }
  if (!errors.contact_number && !/^\d{10}$/.test(form.contact_number)) {
    errors.contact_number = 'Contact number must contain exactly 10 digits.';
  }
  if (!errors.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (!errors.po_number && form.po_number.trim().length > 100) {
    errors.po_number = 'P.O. NO. must be 100 characters or fewer.';
  }

  return errors;
}

function getKeyboardType(field) {
  if (field === 'contact_number' || field === 'pin_code') return 'numeric';
  if (field === 'email') return 'email-address';
  return 'default';
}

export default function NewCustomerScreen({ session, customerId, onSessionUpdate, onBack, onUnauthorized }) {
  const { width } = useWindowDimensions();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [popupMessage, setPopupMessage] = useState('');
  const [isLoading, setIsLoading] = useState(Boolean(customerId));
  const isEdit = Boolean(customerId);
  const { can, refreshPermissions } = usePermissions();

  useEffect(() => {
    if (!customerId) return;
    let mounted = true;
    getCustomer(session, customerId, onSessionUpdate)
      .then((record) => {
        if (!mounted) return;
        setForm(Object.fromEntries(Object.keys(EMPTY_FORM).map((key) => [key, record[key] ?? ''])));
      })
      .catch((error) => {
        if (!mounted) return;
        setFormError(error.message);
        if (error.status === 401) onUnauthorized();
      })
      .finally(() => mounted && setIsLoading(false));
    return () => { mounted = false; };
  }, [customerId]);

  const isDirty = Object.values(form).some((value) => value !== '');

  const updateField = (key, value) => {
    let nextValue = value;
    if (key === 'gst_number') nextValue = value.toUpperCase();
    if (key === 'contact_number') nextValue = value.replace(/[^0-9]/g, '').slice(0, 10);
    if (key === 'state_code') nextValue = value.replace(/[^0-9]/g, '').slice(0, 2);
    if (key === 'pin_code') nextValue = value.slice(0, LIMITS.pin_code);
    setForm((current) => ({ ...current, [key]: nextValue }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setFormError('');
  };

  const handleCancel = () => {
    if (!isDirty) {
      onBack();
      return;
    }
    Alert.alert(
      'Discard changes?',
      'Your entered customer information will be lost.',
      [
        { text: 'Keep Editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: onBack },
      ],
    );
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    const requiredAction = isEdit ? 'update_customer' : 'create_customer';
    if (!can('customer_master', requiredAction)) {
      setFormError('You do not have permission to perform this action.');
      return;
    }
    const nextErrors = validate(form);
    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const payload = Object.fromEntries(
      Object.keys(EMPTY_FORM).map((key) => [key, form[key].trim()]),
    );
    payload.gst_number = payload.gst_number.toUpperCase();
    payload.pin_code = payload.pin_code.trim();

    setIsSubmitting(true);
    try {
      if (isEdit) await updateCustomer(session, customerId, payload, onSessionUpdate);
      else await createCustomer(session, payload, onSessionUpdate);
      setForm(EMPTY_FORM);
      setErrors({});
      setPopupMessage(isEdit ? 'Customer updated successfully.' : 'Customer registered successfully.');
      setTimeout(onBack, 500);
    } catch (error) {
      if (error.status === 401) {
        setFormError(error.message);
        onUnauthorized();
      } else if (error.status === 403) {
        setFormError(error.message || 'You do not have permission to perform this action.');
        refreshPermissions();
      } else if (error.status === 400 && error.payload && typeof error.payload === 'object') {
        const fieldErrors = {};
        const generalErrors = [];
        Object.entries(error.payload).forEach(([key, value]) => {
          if (key in EMPTY_FORM) {
            fieldErrors[key] = Array.isArray(value) ? value.join(' ') : String(value);
          } else {
            generalErrors.push(Array.isArray(value) ? value.join(' ') : String(value));
          }
        });
        setErrors(fieldErrors);
        setFormError(generalErrors.join(' ') || (Object.keys(fieldErrors).length ? '' : 'Please correct the customer registration errors.'));
      } else {
        setFormError(error instanceof Error ? error.message : 'Unable to register customer.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={dashboardStyles.screen}>
      <View style={dashboardStyles.screenHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to dashboard"
          onPress={handleCancel}
          style={dashboardStyles.backButton}
        >
          <Feather name="arrow-left" size={22} color={theme.colors.primaryDark} />
        </Pressable>
        <Text style={dashboardStyles.screenTitle}>{isEdit ? 'Edit Customer' : 'New Customer'}</Text>
      </View>

      {isLoading ? (
        <View style={dashboardStyles.profileState}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={dashboardStyles.profileStateText}>Loading customer…</Text>
        </View>
      ) : (
      <View style={[dashboardStyles.customerForm, width < 700 && dashboardStyles.customerFormCompact]}>
        {formError ? <Text accessibilityRole="alert" style={dashboardStyles.formError}>{formError}</Text> : null}
        {FIELD_CONFIG.map(({ section, fields }) => (
          <View key={section} style={dashboardStyles.formSection}>
            <Text style={dashboardStyles.formSectionTitle}>{section}</Text>
            <View style={dashboardStyles.formGrid}>
              {fields.map(([key, label]) => (
                <View
                  key={key}
                  style={[
                    dashboardStyles.customerField,
                    (key === 'address_line_1' || key === 'address_line_2') && width >= 700
                      ? dashboardStyles.customerFieldWide
                      : null,
                  ]}
                >
                  <Text style={dashboardStyles.fieldLabel}>
                    {label} <Text style={dashboardStyles.requiredMark}>*</Text>
                  </Text>
                  <TextInput
                    value={form[key]}
                    onChangeText={(value) => updateField(key, value)}
                    placeholder={label}
                    placeholderTextColor="#94a8b5"
                    keyboardType={getKeyboardType(key)}
                    autoCapitalize={key === 'gst_number' ? 'characters' : key === 'email' ? 'none' : 'sentences'}
                    autoCorrect={false}
                    maxLength={LIMITS[key]}
                    style={[
                      dashboardStyles.customerInput,
                      errors[key] ? dashboardStyles.customerInputError : null,
                    ]}
                    accessibilityLabel={label}
                  />
                  {errors[key] ? (
                    <Text style={dashboardStyles.fieldError}>{errors[key]}</Text>
                  ) : null}
                </View>
              ))}
            </View>
          </View>
        ))}

        <View style={dashboardStyles.formActions}>
          <AppButton label="Cancel" variant="outline" onPress={handleCancel} disabled={isSubmitting} />
          <AppButton
            label={isEdit ? 'Save' : 'Submit'}
            icon={isEdit ? 'save' : 'check'}
            onPress={handleSubmit}
            loading={isSubmitting}
          />
        </View>
      </View>
      )}

      <ThemePopup
        visible={Boolean(popupMessage)}
        message={popupMessage}
        onDismiss={() => setPopupMessage('')}
      />
    </View>
  );
}
