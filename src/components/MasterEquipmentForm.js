import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../constants/theme';
import dashboardStyles from '../styles/dashboardStyles';
import { createEquipment, getEquipment, updateEquipment } from '../services/masterEquipment';
import ThemePopup from './ThemePopup';
import UniversalDateField from './UniversalDateField';
import AppButton from './AppButton';
import usePermissions from '../permissions/usePermissions';

const EMPTY_FORM = {
  equipment_name: '',
  equipment_id_number: '',
  model_type_make_year: '',
  receipt_date: '',
  date_placed_in_service: '',
  range_size: '',
  least_count: '',
  declared_accuracy: '',
  measurement_uncertainty: '',
  last_calibration_date: '',
  calibration_due_date: '',
  calibration_from: '',
  calibration_certificate_number: '',
  calibrated_by: '',
};

const SECTIONS = [
  ['Equipment Information', [
    ['equipment_name', 'Reference Standard / Master Equipment Name', 'text'],
    ['equipment_id_number', 'ID No. & Serial No.', 'text'],
    ['model_type_make_year', 'Model / Type / Make / Year of Make', 'text'],
  ]],
  ['Receipt and Service Information', [
    ['receipt_date', 'Receipt Date', 'date'],
    ['date_placed_in_service', 'Date Placed in Service', 'date'],
  ]],
  ['Measurement Information', [
    ['range_size', 'Range / Size (mm)', 'text'],
    ['least_count', 'L.C. (µm)', 'text'],
    ['declared_accuracy', 'Declared Accuracy (Permissible Error)', 'textarea'],
    ['measurement_uncertainty', 'Measurement Uncertainty', 'textarea'],
  ]],
  ['Calibration Information', [
    ['last_calibration_date', 'Date of Last Calibration', 'date'],
    ['calibration_due_date', 'Due Date of Calibration', 'date'],
    ['calibration_from', 'Calibration From', 'text'],
    ['calibration_certificate_number', 'Calibration Certificate Number', 'text'],
    ['calibrated_by', 'Calibrated By', 'textarea'],
  ]],
];

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validate(form) {
  const errors = {};
  Object.entries(form).forEach(([key, value]) => {
    if (typeof value !== 'string' || value.trim() === '') errors[key] = 'This field is required.';
  });
  if (!errors.receipt_date && !isValidDate(form.receipt_date)) errors.receipt_date = 'Enter a valid date (YYYY-MM-DD).';
  if (!errors.date_placed_in_service && !isValidDate(form.date_placed_in_service)) {
    errors.date_placed_in_service = 'Enter a valid date (YYYY-MM-DD).';
  } else if (!errors.receipt_date && !errors.date_placed_in_service &&
    form.date_placed_in_service < form.receipt_date) {
    errors.date_placed_in_service = 'Date placed in service cannot be earlier than receipt date.';
  }
  if (!errors.last_calibration_date && !isValidDate(form.last_calibration_date)) {
    errors.last_calibration_date = 'Enter a valid date (YYYY-MM-DD).';
  }
  if (!errors.calibration_due_date && !isValidDate(form.calibration_due_date)) {
    errors.calibration_due_date = 'Enter a valid date (YYYY-MM-DD).';
  } else if (!errors.last_calibration_date && !errors.calibration_due_date &&
    form.calibration_due_date <= form.last_calibration_date) {
    errors.calibration_due_date = 'Calibration due date must be later than last calibration date.';
  }
  return errors;
}

export default function MasterEquipmentForm({ session, equipmentId, onSessionUpdate, onBack, onUnauthorized }) {
  const { width } = useWindowDimensions();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isLoading, setIsLoading] = useState(Boolean(equipmentId));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [popupMessage, setPopupMessage] = useState('');
  const isEdit = Boolean(equipmentId);
  const { can, refreshPermissions } = usePermissions();

  useEffect(() => {
    if (!equipmentId) return;
    let mounted = true;
    getEquipment(session, equipmentId, onSessionUpdate)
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
  }, [equipmentId]);

  const updateField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setFormError('');
  };

  const handleCancel = () => {
    if (!Object.values(form).some((value) => value !== '')) {
      onBack();
      return;
    }
    Alert.alert('Discard changes?', 'Your entered equipment information will be lost.', [
      { text: 'Keep Editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: onBack },
    ]);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    const requiredAction = isEdit ? 'update_equipment' : 'create_equipment';
    if (!can('master_equipment', requiredAction)) {
      setFormError('You do not have permission to perform this action.');
      return;
    }
    const nextErrors = validate(form);
    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length) {
      return;
    }

    const payload = Object.fromEntries(
      Object.entries(form).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]),
    );
    setIsSubmitting(true);
    try {
      if (isEdit) await updateEquipment(session, equipmentId, payload, onSessionUpdate);
      else await createEquipment(session, payload, onSessionUpdate);
      setPopupMessage(isEdit ? 'Equipment updated successfully.' : 'Equipment registered successfully.');
      setTimeout(onBack, 400);
    } catch (error) {
      if (error.status === 401) {
        setFormError(error.message);
        onUnauthorized();
      } else if (error.status === 403) {
        setFormError(error.message || 'You do not have permission to perform this action.');
        refreshPermissions();
      } else if (error.status === 400 && error.payload) {
        const fieldErrors = {};
        const generalErrors = [];
        Object.entries(error.payload).forEach(([key, value]) => {
          const message = Array.isArray(value) ? value.join(' ') : String(value);
          if (key in EMPTY_FORM) fieldErrors[key] = message;
          else generalErrors.push(message);
        });
        setErrors(fieldErrors);
        setFormError(generalErrors.join(' ') || (Object.keys(fieldErrors).length ? '' : 'Please correct the equipment registration errors.'));
      } else if (error.status >= 500) {
        setFormError('A server error occurred. Please try again.');
      } else {
        setFormError(error.message || 'Unable to save equipment.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={dashboardStyles.screen}>
      <View style={dashboardStyles.screenHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={handleCancel} style={dashboardStyles.backButton}>
          <Feather name="arrow-left" size={22} color={theme.colors.primaryDark} />
        </Pressable>
        <Text style={dashboardStyles.screenTitle}>{isEdit ? 'Edit Master Equipment' : 'Register Master Equipment'}</Text>
      </View>

      {isLoading ? (
        <View style={dashboardStyles.profileState}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={dashboardStyles.profileStateText}>Loading equipment…</Text>
        </View>
      ) : (
        <View style={[dashboardStyles.customerForm, width < 700 && dashboardStyles.customerFormCompact]}>
          {formError ? <Text accessibilityRole="alert" style={dashboardStyles.formError}>{formError}</Text> : null}
          {SECTIONS.map(([section, fields]) => (
            <View key={section} style={dashboardStyles.formSection}>
              <Text style={dashboardStyles.formSectionTitle}>{section}</Text>
              <View style={dashboardStyles.formGrid}>
                {fields.map(([key, label, type]) => (
                  <View key={key} style={dashboardStyles.customerField}>
                    {type === 'date' ? (
                      <UniversalDateField
                        value={form[key]}
                        onChange={(value) => updateField(key, value)}
                        label={label}
                        error={errors[key]}
                        minimumDate={
                          key === 'date_placed_in_service' ? form.receipt_date :
                          key === 'calibration_due_date' ? form.last_calibration_date :
                          undefined
                        }
                      />
                    ) : (
                      <>
                        <Text style={dashboardStyles.fieldLabel}>{label} <Text style={dashboardStyles.requiredMark}>*</Text></Text>
                        <TextInput
                          value={form[key]}
                          onChangeText={(value) => updateField(key, value)}
                          placeholder={label}
                          placeholderTextColor="#94a8b5"
                          multiline={type === 'textarea'}
                          numberOfLines={type === 'textarea' ? 4 : 1}
                          style={[
                            dashboardStyles.customerInput,
                            type === 'textarea' && dashboardStyles.customerTextarea,
                            errors[key] ? dashboardStyles.customerInputError : null,
                          ]}
                          accessibilityLabel={label}
                        />
                        {errors[key] ? <Text style={dashboardStyles.fieldError}>{errors[key]}</Text> : null}
                      </>
                    )}
                  </View>
                ))}
              </View>
            </View>
          ))}
          <View style={dashboardStyles.formActions}>
            <AppButton label="Cancel" variant="outline" onPress={handleCancel} disabled={isSubmitting} />
            <AppButton label={isEdit ? 'Save' : 'Submit'} icon={isEdit ? 'save' : 'check'} onPress={handleSubmit} loading={isSubmitting} />
          </View>
        </View>
      )}
      <ThemePopup visible={Boolean(popupMessage)} message={popupMessage} onDismiss={() => setPopupMessage('')} />
    </View>
  );
}
