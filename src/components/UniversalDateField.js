import React, { useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Feather } from '@expo/vector-icons';
import theme from '../constants/theme';
import dashboardStyles from '../styles/dashboardStyles';

export function parseIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toIsoDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDisplayDate(value) {
  const date = parseIsoDate(value);
  if (!date) return '';
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getFullYear()}`;
}

export default function UniversalDateField({
  value,
  onChange,
  label,
  error,
  minimumDate,
  maximumDate,
  required = true,
}) {
  const [showPicker, setShowPicker] = useState(false);
  const existingDate = parseIsoDate(value);

  if (Platform.OS === 'web') {
    return (
      <View>
        {label ? (
          <Text style={dashboardStyles.fieldLabel}>
            {label}
            {required ? <Text style={dashboardStyles.requiredMark}> *</Text> : null}
          </Text>
        ) : null}
        {React.createElement('input', {
          type: 'date',
          value: value || '',
          'aria-label': label,
          min: minimumDate || undefined,
          max: maximumDate || undefined,
          onChange: (event) => onChange(event.target.value || ''),
          style: {
            width: '100%',
            minHeight: 46,
            boxSizing: 'border-box',
            border: error ? '1px solid #c43d4b' : '1px solid #d7e0e6',
            borderRadius: 9,
            padding: '0 12px',
            color: '#12334c',
            backgroundColor: '#fff',
            fontFamily: 'Montserrat',
            fontSize: 14,
          },
        })}
        {error ? <Text style={dashboardStyles.fieldError}>{error}</Text> : null}
      </View>
    );
  }

  return (
    <View>
      {label ? (
        <Text style={dashboardStyles.fieldLabel}>
          {label}
          {required ? <Text style={dashboardStyles.requiredMark}> *</Text> : null}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label ? `Select ${label}` : 'Select date'}
        onPress={() => setShowPicker(true)}
        style={[
          dashboardStyles.universalDateButton,
          error ? dashboardStyles.customerInputError : null,
        ]}
      >
        <Text style={[
          dashboardStyles.universalDateText,
          !value && dashboardStyles.universalDatePlaceholder,
        ]}>
          {value ? formatDisplayDate(value) : 'Select date'}
        </Text>
        <Feather name="calendar" size={20} color={theme.colors.primaryDark} />
      </Pressable>
      {error ? <Text style={dashboardStyles.fieldError}>{error}</Text> : null}
      {showPicker ? (
        <DateTimePicker
          value={existingDate || new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          minimumDate={parseIsoDate(minimumDate)}
          maximumDate={parseIsoDate(maximumDate)}
          onChange={(_event, selectedDate) => {
            setShowPicker(false);
            if (selectedDate) onChange(toIsoDate(selectedDate));
          }}
        />
      ) : null}
    </View>
  );
}
