import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../../../constants/theme';
import dashboardStyles from '../../../styles/dashboardStyles';
import AppButton from '../../../components/AppButton';
import ConfirmDialog from '../../../components/ConfirmDialog';
import ThemePopup from '../../../components/ThemePopup';
import { formatDisplayDate } from '../../../components/UniversalDateField';
import WorkOrderStatusBadge from '../components/WorkOrderStatusBadge';
import WorkOrderEquipmentList from '../components/WorkOrderEquipmentList';
import usePermissions from '../../../permissions/usePermissions';
import {
  deleteWorkOrder,
  getWorkOrder,
  patchWorkOrder,
} from '../services/workOrderService';
import {
  WORK_ORDER_STATUS_OPTIONS,
  validateStatusEquipmentCount,
} from '../validations/workOrderValidation';
import workOrderStyles from '../workOrderStyles';

export default function WorkOrderDetails({
  session,
  onSessionUpdate,
  workOrderId,
  onBack,
  onEdit,
  onDeleted,
  onUnauthorized,
  initialNotice = '',
  onClearNotice,
}) {
  const { can, refreshPermissions } = usePermissions();
  const canEdit = can('work_orders', 'update_work_order');
  const canDelete = can('work_orders', 'delete_work_order');
  const canViewEquipment = can('work_orders', 'view_equipment');

  const [record, setRecord] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [popupMessage, setPopupMessage] = useState(initialNotice || '');

  const [selectedStatus, setSelectedStatus] = useState('');
  const [statusError, setStatusError] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (initialNotice) {
      setPopupMessage(initialNotice);
      if (onClearNotice) onClearNotice();
    }
  }, [initialNotice]);

  const load = async ({ silent = false } = {}) => {
    if (!silent) setIsLoading(true);
    setPageError('');
    try {
      const data = await getWorkOrder(session, workOrderId, onSessionUpdate);
      setRecord(data);
      setSelectedStatus(data?.status || 'open');
    } catch (error) {
      setPageError(error?.message || 'Unable to load work order details.');
      if (error?.status === 401 && onUnauthorized) onUnauthorized();
      if (error?.status === 403) refreshPermissions();
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [workOrderId]);

  const handleUpdateStatus = async () => {
    if (!record || isUpdatingStatus || selectedStatus === record.status || !canEdit) return;
    setStatusError('');

    const equipmentCount =
      typeof record.equipment_count === 'number'
        ? record.equipment_count
        : Array.isArray(record.equipment_items)
          ? record.equipment_items.length
          : 0;

    const countError = validateStatusEquipmentCount(
      selectedStatus,
      Number(record.quantity),
      equipmentCount,
    );
    if (countError) {
      setStatusError(countError);
      return;
    }

    setIsUpdatingStatus(true);
    try {
      const updated = await patchWorkOrder(
        session,
        workOrderId,
        { status: selectedStatus },
        onSessionUpdate,
      );
      setRecord(updated);
      setSelectedStatus(updated?.status || selectedStatus);
      setPopupMessage(`Work Order status updated to ${selectedStatus}.`);
    } catch (error) {
      if (error?.status === 401 && onUnauthorized) {
        onUnauthorized();
        return;
      }
      if (error?.status === 400 && error?.payload) {
        const messages = [];
        Object.values(error.payload).forEach((val) => {
          messages.push(Array.isArray(val) ? val.join(' ') : String(val));
        });
        setStatusError(messages.join(' ') || error.message);
      } else {
        setStatusError(error?.message || 'Unable to update status.');
        if (error?.status === 403) refreshPermissions();
      }
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const confirmDelete = async () => {
    if (isDeleting || !canDelete) return;
    setIsDeleting(true);
    try {
      await deleteWorkOrder(session, workOrderId, onSessionUpdate);
      setIsConfirmingDelete(false);
      if (onDeleted) onDeleted(`Work Order #${workOrderId} deleted successfully.`);
      else onBack();
    } catch (error) {
      setIsConfirmingDelete(false);
      setPopupMessage(error?.message || 'Unable to delete work order.');
      if (error?.status === 401 && onUnauthorized) onUnauthorized();
      if (error?.status === 403) refreshPermissions();
    } finally {
      setIsDeleting(false);
    }
  };

  const equipmentCount =
    record && typeof record.equipment_count === 'number'
      ? record.equipment_count
      : Array.isArray(record?.equipment_items)
        ? record.equipment_items.length
        : 0;

  return (
    <View style={dashboardStyles.screen}>
      <View style={dashboardStyles.screenHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={onBack}
          style={dashboardStyles.backButton}
        >
          <Feather name="arrow-left" size={22} color={theme.colors.primaryDark} />
        </Pressable>
        <Text style={dashboardStyles.screenTitle}>Work Order Details</Text>
      </View>

      {isLoading ? (
        <View style={dashboardStyles.profileState}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={dashboardStyles.profileStateText}>Loading work order details…</Text>
        </View>
      ) : pageError && !record ? (
        <View style={dashboardStyles.profileState}>
          <Text accessibilityRole="alert" style={dashboardStyles.formError}>{pageError}</Text>
        </View>
      ) : !record ? (
        <View style={dashboardStyles.profileState}>
          <Text style={dashboardStyles.profileStateText}>Work Order not found.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 28 }}>
          <View style={workOrderStyles.wrapper}>
            <View style={workOrderStyles.sectionCard}>
              <View style={workOrderStyles.sectionHeaderRow}>
                <View>
                  <Text style={workOrderStyles.sectionTitle}>
                    Work Order #{record.id}
                    {record.vo_number ? ` — ${record.vo_number}` : ''}
                  </Text>
                  <Text style={workOrderStyles.sectionSubtitle}>
                    {record.work_order_customer_name || record.certificate_customer_name || '-'}
                  </Text>
                </View>

                <View style={workOrderStyles.actionRowInline}>
                  <WorkOrderStatusBadge status={record.status} />
                  <Text
                    style={[
                      dashboardStyles.statusBadge,
                      record.is_active ? dashboardStyles.statusActive : dashboardStyles.statusInactive,
                    ]}
                  >
                    {record.is_active ? 'Active' : 'Inactive'}
                  </Text>
                  <View style={workOrderStyles.countChip}>
                    <Text style={workOrderStyles.countChipText}>
                      Equipment: {equipmentCount} / {record.quantity ?? 0}
                    </Text>
                  </View>
                </View>
              </View>

              {(canEdit || canDelete) && record.is_active !== false ? (
                <View style={[dashboardStyles.formActions, { marginBottom: 4 }]}>
                  {canEdit ? (
                    <AppButton label="Edit Work Order" icon="edit-2" variant="outline" onPress={onEdit} />
                  ) : null}
                  {canDelete ? (
                    <AppButton
                      label="Delete Work Order"
                      icon="trash-2"
                      variant="danger"
                      onPress={() => setIsConfirmingDelete(true)}
                      disabled={isDeleting}
                    />
                  ) : null}
                </View>
              ) : null}
            </View>

            <View style={workOrderStyles.sectionCard}>
              <Text style={workOrderStyles.sectionTitle}>Work Order Information</Text>
              {[
                ['V.O. Number', record.vo_number],
                ['Challan Number', record.challan_number],
                ['Challan Date', record.challan_date ? formatDisplayDate(record.challan_date) || record.challan_date : '-'],
                ['Receipt Date', record.receipt_date ? formatDisplayDate(record.receipt_date) || record.receipt_date : '-'],
                ['Declared Quantity (IUC / UUC / DUC)', record.quantity],
                ['Active Equipment Count', equipmentCount],
                ['Received By', record.received_by],
                ['Through Required in Certificate', record.through_required_in_certificate ? 'Yes' : 'No'],
                ['Remarks', record.remarks],
              ].map(([label, value], idx, arr) => (
                <View
                  key={label}
                  style={[dashboardStyles.profileRow, idx === arr.length - 1 && dashboardStyles.profileRowLast]}
                >
                  <Text style={dashboardStyles.profileLabel}>{label}</Text>
                  <Text selectable style={dashboardStyles.profileValue}>{value !== null && value !== undefined && value !== '' ? String(value) : '-'}</Text>
                </View>
              ))}
            </View>

            <View style={workOrderStyles.sectionCard}>
              <Text style={workOrderStyles.sectionTitle}>Customer Information</Text>
              {[
                ['Customer Master ID', record.customer],
                ['Work Order Customer Name', record.work_order_customer_name],
                ['Certificate Customer Name', record.certificate_customer_name],
                ['Billing Customer Name', record.billing_customer_name],
                ['Customer Address Line 1', record.customer_address_line_1],
                ['Customer Address Line 2', record.customer_address_line_2],
                ['Work Order Address Line 1', record.work_order_address_line_1],
                ['Work Order Address Line 2', record.work_order_address_line_2],
              ].map(([label, value], idx, arr) => (
                <View
                  key={label}
                  style={[dashboardStyles.profileRow, idx === arr.length - 1 && dashboardStyles.profileRowLast]}
                >
                  <Text style={dashboardStyles.profileLabel}>{label}</Text>
                  <Text selectable style={dashboardStyles.profileValue}>{value ?? '-'}</Text>
                </View>
              ))}
            </View>

            {canEdit && record.is_active !== false ? (
              <View style={workOrderStyles.sectionCard}>
                <Text style={workOrderStyles.sectionTitle}>Status Management</Text>
                <Text style={[workOrderStyles.sectionSubtitle, { marginBottom: 12 }]}>
                  Open and Completed statuses require active equipment count to match the declared quantity.
                </Text>
                <View style={workOrderStyles.pillGroup}>
                  {WORK_ORDER_STATUS_OPTIONS.map((option) => {
                    const selected = selectedStatus === option.value;
                    return (
                      <Pressable
                        key={option.value}
                        accessibilityRole="button"
                        disabled={isUpdatingStatus}
                        onPress={() => {
                          setSelectedStatus(option.value);
                          setStatusError('');
                        }}
                        style={[
                          workOrderStyles.pillOption,
                          selected && workOrderStyles.pillOptionSelected,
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
                  <AppButton
                    label="Update Status"
                    icon="check"
                    disabled={selectedStatus === record.status || isUpdatingStatus}
                    loading={isUpdatingStatus}
                    onPress={handleUpdateStatus}
                    style={{ minHeight: 42 }}
                  />
                </View>
                {statusError ? (
                  <Text accessibilityRole="alert" style={[dashboardStyles.fieldError, { marginTop: 10 }]}>
                    {statusError}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {canViewEquipment ? (
              <WorkOrderEquipmentList
                session={session}
                onSessionUpdate={onSessionUpdate}
                onUnauthorized={onUnauthorized}
                workOrderId={record.id}
                workOrderStatus={record.status}
                workOrderActive={record.is_active}
                declaredQuantity={record.quantity}
                equipmentCount={equipmentCount}
                onEquipmentChanged={() => load({ silent: true })}
              />
            ) : null}

            <View style={workOrderStyles.sectionCard}>
              <Text style={workOrderStyles.sectionTitle}>System & Audit Information</Text>
              {['created_by', 'updated_by', 'created_at', 'updated_at'].map((key, idx, arr) => (
                <View
                  key={key}
                  style={[dashboardStyles.profileRow, idx === arr.length - 1 && dashboardStyles.profileRowLast]}
                >
                  <Text style={dashboardStyles.profileLabel}>
                    {key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                  </Text>
                  <Text selectable style={dashboardStyles.profileValue}>{record[key] ?? '-'}</Text>
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
      )}

      <ConfirmDialog
        visible={isConfirmingDelete}
        title="Delete Work Order?"
        message={`Are you sure you want to deactivate Work Order #${record?.id}${record?.work_order_customer_name ? ` for ${record.work_order_customer_name}` : ''}?`}
        confirmLabel="Delete"
        destructive
        isLoading={isDeleting}
        onCancel={() => setIsConfirmingDelete(false)}
        onConfirm={confirmDelete}
      />

      <ThemePopup
        visible={Boolean(popupMessage)}
        message={popupMessage}
        onDismiss={() => setPopupMessage('')}
      />
    </View>
  );
}
