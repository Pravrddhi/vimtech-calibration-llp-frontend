import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../../../constants/theme';
import dashboardStyles from '../../../styles/dashboardStyles';
import UniversalDateField from '../../../components/UniversalDateField';
import EquipmentSearchSelect from './EquipmentSearchSelect';
import workOrderStyles from '../workOrderStyles';

const EQUIPMENT_FIELDS = [
  ['equipment_certificate_name', 'Name of Equipment / Instrument in Certificate', 'text'],
  ['equipment_reference_code', 'Equipment Reference Code', 'text'],
  ['equipment_name', 'Equipment Name', 'text'],
  ['range_size_capacity', 'Range / Size / Capacity', 'text'],
  ['least_count_step', 'L.C. / Step', 'text'],
  ['range_tolerance_details', 'Range / Tolerance Details', 'textarea'],
  ['least_count_step_details', 'L.C. / Step Details', 'text'],
  ['grade_accuracy', 'Grade / Accuracy', 'text'],
  ['measurement_uncertainty', 'Measurement Uncertainty', 'text'],
  ['quantity', 'Quantity', 'number'],
  ['id_number', 'ID Number', 'text'],
  ['serial_number', 'Serial Number', 'text'],
  ['make_model', 'Make / Model', 'text'],
  ['work_order_number', 'Work Order Number', 'text'],
  ['calibration_requirement', 'Calibration Requirement', 'text'],
  ['frequency_months', 'Frequency (Months)', 'number'],
  ['delivery_commitment_date', 'Delivery Commitment Date', 'date'],
  ['part_number', 'Part Number', 'text'],
  ['part_name', 'Part Name', 'text'],
  ['drawing_number', 'Drawing Number', 'text'],
  ['department', 'Department', 'text'],
  ['condition_at_receipt', 'Condition at Receipt', 'textarea'],
  ['additional_information', 'Additional Information', 'textarea'],
  ['source_customer', 'Source Customer', 'text'],
];

export default function WorkOrderEquipmentForm({
  session,
  onSessionUpdate,
  onUnauthorized,
  title,
  subtitle,
  item,
  selectedEquipment,
  errors = {},
  generalError = '',
  onSelectMasterEquipment,
  onChangeField,
  defaultExpanded = true,
  collapsible = true,
  onRemove,
  removeLabel = 'Remove',
  disabled = false,
  zIndex = 1,
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const hasErrors = Boolean(generalError) || Object.keys(errors).length > 0;
  const isOpen = collapsible ? expanded || hasErrors : true;

  const summary = [
    item.equipment_certificate_name || item.equipment_name || '',
    item.serial_number ? `S/N: ${item.serial_number}` : '',
    item.equipment_reference_code ? `Ref: ${item.equipment_reference_code}` : '',
  ].filter(Boolean).join(' • ');

  return (
    <View style={[workOrderStyles.equipmentCard, { zIndex }]}>
      <View style={workOrderStyles.equipmentCardHeader}>
        <Pressable
          accessibilityRole="button"
          onPress={() => collapsible && setExpanded((prev) => !prev)}
          style={workOrderStyles.equipmentCardTitleWrap}
        >
          <Text style={workOrderStyles.equipmentCardTitle}>{title}</Text>
          {subtitle ? (
            <Text style={workOrderStyles.equipmentCardMeta}>{subtitle}</Text>
          ) : summary ? (
            <Text style={workOrderStyles.equipmentCardMeta} numberOfLines={1}>
              {summary}
            </Text>
          ) : (
            <Text style={workOrderStyles.equipmentCardMeta}>
              Not populated yet — select from Master Equipment or enter details
            </Text>
          )}
        </Pressable>

        <View style={workOrderStyles.actionRowInline}>
          {hasErrors ? (
            <Text style={[dashboardStyles.statusBadge, workOrderStyles.badgeCancelled]}>
              Needs attention
            </Text>
          ) : null}
          {onRemove ? (
            <Pressable
              accessibilityRole="button"
              disabled={disabled}
              onPress={onRemove}
              style={[
                workOrderStyles.pillOption,
                { borderColor: '#f0b8bd', backgroundColor: '#fff4f5', minHeight: 34, paddingHorizontal: 10 },
              ]}
            >
              <Text style={[workOrderStyles.pillOptionText, { color: '#b52e3b', fontSize: 12 }]}>
                {removeLabel}
              </Text>
            </Pressable>
          ) : null}
          {collapsible ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isOpen ? `Collapse ${title}` : `Expand ${title}`}
              onPress={() => setExpanded((prev) => !prev)}
              style={workOrderStyles.clearIconButton}
            >
              <Feather
                name={isOpen ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={theme.colors.primaryDark}
              />
            </Pressable>
          ) : null}
        </View>
      </View>

      {isOpen ? (
        <View style={workOrderStyles.equipmentCardBody}>
          {generalError ? (
            <Text accessibilityRole="alert" style={dashboardStyles.formError}>
              {generalError}
            </Text>
          ) : null}

          <View style={{ marginBottom: 16, zIndex: 25 }}>
            <Text style={workOrderStyles.subHeading}>Section A – Master Equipment Selection</Text>
            <EquipmentSearchSelect
              session={session}
              onSessionUpdate={onSessionUpdate}
              onUnauthorized={onUnauthorized}
              selectedEquipment={selectedEquipment}
              selectedId={item.master_equipment}
              onSelect={onSelectMasterEquipment}
              error={errors.master_equipment}
              disabled={disabled}
            />
          </View>

          <Text style={workOrderStyles.subHeading}>Section B – Equipment Details</Text>
          <View style={workOrderStyles.fieldGrid}>
            {EQUIPMENT_FIELDS.map(([key, label, type]) => (
              <View
                key={key}
                style={type === 'textarea' ? workOrderStyles.fieldFull : workOrderStyles.fieldHalf}
              >
                {type === 'date' ? (
                  <UniversalDateField
                    label={label}
                    value={item[key] ?? ''}
                    onChange={(value) => onChangeField(key, value)}
                    required={false}
                    error={errors[key]}
                  />
                ) : (
                  <>
                    <Text style={dashboardStyles.fieldLabel}>{label}</Text>
                    <TextInput
                      value={String(item[key] ?? '')}
                      editable={!disabled}
                      onChangeText={(value) => {
                        if (type === 'number') {
                          onChangeField(key, value.replace(/[^0-9]/g, ''));
                        } else {
                          onChangeField(key, value);
                        }
                      }}
                      placeholder={label}
                      placeholderTextColor="#94a8b5"
                      keyboardType={type === 'number' ? 'number-pad' : 'default'}
                      multiline={type === 'textarea'}
                      numberOfLines={type === 'textarea' ? 3 : 1}
                      accessibilityLabel={label}
                      style={[
                        dashboardStyles.customerInput,
                        type === 'textarea' && dashboardStyles.customerTextarea,
                        errors[key] ? dashboardStyles.customerInputError : null,
                        disabled && dashboardStyles.actionDisabled,
                      ]}
                    />
                    {errors[key] ? (
                      <Text style={dashboardStyles.fieldError}>{errors[key]}</Text>
                    ) : null}
                  </>
                )}
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}
