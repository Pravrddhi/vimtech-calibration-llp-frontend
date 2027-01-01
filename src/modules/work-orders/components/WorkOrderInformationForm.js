import React from 'react';
import { Pressable, Switch, Text, TextInput, View } from 'react-native';
import theme from '../../../constants/theme';
import dashboardStyles from '../../../styles/dashboardStyles';
import UniversalDateField from '../../../components/UniversalDateField';
import { WORK_ORDER_STATUS_OPTIONS } from '../validations/workOrderValidation';
import workOrderStyles from '../workOrderStyles';

export default function WorkOrderInformationForm({
  form,
  errors,
  onChangeField,
  onQuantityChange,
  equipmentCount,
  disabled = false,
}) {
  return (
    <View style={[workOrderStyles.sectionCard, { zIndex: 10 }]}>
      <View style={workOrderStyles.sectionHeaderRow}>
        <View>
          <Text style={workOrderStyles.sectionTitle}>Section B – Work Order Information</Text>
          <Text style={workOrderStyles.sectionSubtitle}>
            Quantity controls how many equipment entries belong to this Work Order.
          </Text>
        </View>
        {typeof equipmentCount === 'number' ? (
          <View style={workOrderStyles.countChip}>
            <Text style={workOrderStyles.countChipText}>
              Equipment Entries: {equipmentCount} / {form.quantity || 0}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={workOrderStyles.fieldGrid}>
        <View style={workOrderStyles.fieldHalf}>
          <Text style={dashboardStyles.fieldLabel}>V.O. No.</Text>
          <TextInput
            value={form.vo_number ?? ''}
            editable={!disabled}
            onChangeText={(value) => onChangeField('vo_number', value)}
            placeholder="e.g. VO-2027-001"
            placeholderTextColor="#94a8b5"
            accessibilityLabel="V.O. No."
            style={[
              dashboardStyles.customerInput,
              errors.vo_number ? dashboardStyles.customerInputError : null,
            ]}
          />
          {errors.vo_number ? <Text style={dashboardStyles.fieldError}>{errors.vo_number}</Text> : null}
        </View>

        <View style={workOrderStyles.fieldHalf}>
          <Text style={dashboardStyles.fieldLabel}>Challan No. / Reference</Text>
          <TextInput
            value={form.challan_number ?? ''}
            editable={!disabled}
            onChangeText={(value) => onChangeField('challan_number', value)}
            placeholder="e.g. Challan No 1878"
            placeholderTextColor="#94a8b5"
            accessibilityLabel="Challan No. / Reference"
            style={[
              dashboardStyles.customerInput,
              errors.challan_number ? dashboardStyles.customerInputError : null,
            ]}
          />
          {errors.challan_number ? <Text style={dashboardStyles.fieldError}>{errors.challan_number}</Text> : null}
        </View>

        <View style={workOrderStyles.fieldHalf}>
          <UniversalDateField
            label="Challan Date"
            value={form.challan_date}
            onChange={(value) => onChangeField('challan_date', value)}
            required={false}
            error={errors.challan_date}
          />
        </View>

        <View style={workOrderStyles.fieldHalf}>
          <UniversalDateField
            label="Receipt Date"
            value={form.receipt_date}
            onChange={(value) => onChangeField('receipt_date', value)}
            required={false}
            error={errors.receipt_date}
          />
        </View>

        <View style={workOrderStyles.fieldHalf}>
          <Text style={dashboardStyles.fieldLabel}>
            Quantity of IUC / UUC / DUC <Text style={dashboardStyles.requiredMark}>*</Text>
          </Text>
          <TextInput
            value={String(form.quantity ?? '')}
            editable={!disabled}
            keyboardType="number-pad"
            onChangeText={(value) => {
              const cleaned = value.replace(/[^0-9]/g, '');
              if (onQuantityChange) onQuantityChange(cleaned);
              else onChangeField('quantity', cleaned);
            }}
            placeholder="Enter quantity"
            placeholderTextColor="#94a8b5"
            accessibilityLabel="Quantity of IUC / UUC / DUC"
            style={[
              dashboardStyles.customerInput,
              errors.quantity ? dashboardStyles.customerInputError : null,
            ]}
          />
          {errors.quantity ? <Text style={dashboardStyles.fieldError}>{errors.quantity}</Text> : null}
        </View>

        <View style={workOrderStyles.fieldHalf}>
          <Text style={dashboardStyles.fieldLabel}>Received By</Text>
          <TextInput
            value={form.received_by ?? ''}
            editable={!disabled}
            onChangeText={(value) => onChangeField('received_by', value)}
            placeholder="Receiver name"
            placeholderTextColor="#94a8b5"
            accessibilityLabel="Received By"
            style={[
              dashboardStyles.customerInput,
              errors.received_by ? dashboardStyles.customerInputError : null,
            ]}
          />
          {errors.received_by ? <Text style={dashboardStyles.fieldError}>{errors.received_by}</Text> : null}
        </View>

        <View style={workOrderStyles.fieldHalf}>
          <Text style={dashboardStyles.fieldLabel}>Through Required in Certificate</Text>
          <View style={workOrderStyles.toggleRow}>
            <Text style={workOrderStyles.toggleLabel}>
              {form.through_required_in_certificate ? 'Yes' : 'No'}
            </Text>
            <Switch
              value={Boolean(form.through_required_in_certificate)}
              disabled={disabled}
              onValueChange={(value) => onChangeField('through_required_in_certificate', value)}
              trackColor={{ false: '#c7d6df', true: theme.colors.secondary }}
              thumbColor={form.through_required_in_certificate ? theme.colors.primaryDark : '#f4f7f9'}
              accessibilityLabel="Through Required in Certificate"
            />
          </View>
          {errors.through_required_in_certificate ? (
            <Text style={dashboardStyles.fieldError}>{errors.through_required_in_certificate}</Text>
          ) : null}
        </View>

        <View style={workOrderStyles.fieldHalf}>
          <Text style={dashboardStyles.fieldLabel}>
            Work Order Status <Text style={dashboardStyles.requiredMark}>*</Text>
          </Text>
          <View style={workOrderStyles.pillGroup}>
            {WORK_ORDER_STATUS_OPTIONS.map((option) => {
              const selected = form.status === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
                  disabled={disabled}
                  onPress={() => onChangeField('status', option.value)}
                  style={[
                    workOrderStyles.pillOption,
                    selected && workOrderStyles.pillOptionSelected,
                    disabled && dashboardStyles.actionDisabled,
                  ]}
                >
                  <Text
                    style={[
                      workOrderStyles.pillOptionText,
                      selected && workOrderStyles.pillOptionTextSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {errors.status ? <Text style={dashboardStyles.fieldError}>{errors.status}</Text> : null}
          {errors.equipment_count ? (
            <Text style={dashboardStyles.fieldError}>{errors.equipment_count}</Text>
          ) : null}
        </View>

        <View style={workOrderStyles.fieldFull}>
          <Text style={dashboardStyles.fieldLabel}>Remarks</Text>
          <TextInput
            value={form.remarks ?? ''}
            editable={!disabled}
            onChangeText={(value) => onChangeField('remarks', value)}
            placeholder="Additional work order remarks"
            placeholderTextColor="#94a8b5"
            multiline
            numberOfLines={3}
            accessibilityLabel="Remarks"
            style={[
              dashboardStyles.customerInput,
              dashboardStyles.customerTextarea,
              errors.remarks ? dashboardStyles.customerInputError : null,
            ]}
          />
          {errors.remarks ? <Text style={dashboardStyles.fieldError}>{errors.remarks}</Text> : null}
        </View>
      </View>
    </View>
  );
}
