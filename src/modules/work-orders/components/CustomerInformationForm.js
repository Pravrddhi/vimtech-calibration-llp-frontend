import React from 'react';
import { Text, TextInput, View } from 'react-native';
import dashboardStyles from '../../../styles/dashboardStyles';
import CustomerSearchSelect from './CustomerSearchSelect';
import workOrderStyles from '../workOrderStyles';

const SNAPSHOT_FIELDS = [
  ['certificate_customer_name', 'Certificate Customer Name'],
  ['billing_customer_name', 'Billing Customer Name'],
  ['work_order_customer_name', 'Work Order Customer Name'],
  ['customer_address_line_1', 'Customer Address Line 1'],
  ['customer_address_line_2', 'Customer Address Line 2'],
  ['work_order_address_line_1', 'Work Order Address Line 1'],
  ['work_order_address_line_2', 'Work Order Address Line 2'],
];

const REFERENCE_FIELDS = [
  ['city', 'City'],
  ['pin_code', 'Pin Code'],
  ['state', 'State'],
  ['country', 'Country'],
  ['gst_number', 'GST Number'],
  ['contact_person_name', 'Contact Person'],
  ['contact_number', 'Contact Number'],
  ['email', 'Email'],
];

export default function CustomerInformationForm({
  session,
  onSessionUpdate,
  onUnauthorized,
  form,
  errors,
  selectedCustomer,
  onSelectCustomer,
  onChangeField,
  disabled = false,
}) {
  return (
    <View style={[workOrderStyles.sectionCard, { zIndex: 30 }]}>
      <View style={workOrderStyles.sectionHeaderRow}>
        <View>
          <Text style={workOrderStyles.sectionTitle}>Section A – Customer Selection & Details</Text>
          <Text style={workOrderStyles.sectionSubtitle}>
            Select a customer from Customer Master. Snapshot values can be overridden without changing the linked customer.
          </Text>
        </View>
      </View>

      <CustomerSearchSelect
        session={session}
        onSessionUpdate={onSessionUpdate}
        onUnauthorized={onUnauthorized}
        selectedCustomer={selectedCustomer}
        onSelect={onSelectCustomer}
        error={errors.customer}
        disabled={disabled}
      />

      {selectedCustomer ? (
        <View style={workOrderStyles.referenceBox}>
          <Text style={workOrderStyles.referenceTitle}>Customer Master Reference Details</Text>
          <View style={workOrderStyles.referenceGrid}>
            {REFERENCE_FIELDS.map(([key, label]) => (
              <View key={key} style={workOrderStyles.referenceItem}>
                <Text style={workOrderStyles.referenceLabel}>{label}</Text>
                <Text style={workOrderStyles.referenceValue}>
                  {selectedCustomer[key] || '-'}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <View style={[workOrderStyles.fieldGrid, { marginTop: 16 }]}>
        {SNAPSHOT_FIELDS.map(([key, label]) => (
          <View key={key} style={workOrderStyles.fieldHalf}>
            <Text style={dashboardStyles.fieldLabel}>{label}</Text>
            <TextInput
              value={form[key] ?? ''}
              editable={!disabled}
              onChangeText={(value) => onChangeField(key, value)}
              placeholder={label}
              placeholderTextColor="#94a8b5"
              accessibilityLabel={label}
              style={[
                dashboardStyles.customerInput,
                errors[key] ? dashboardStyles.customerInputError : null,
                disabled && dashboardStyles.actionDisabled,
              ]}
            />
            {errors[key] ? (
              <Text style={dashboardStyles.fieldError}>{errors[key]}</Text>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}
