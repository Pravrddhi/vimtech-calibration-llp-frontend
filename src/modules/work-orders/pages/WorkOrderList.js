import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../../../constants/theme';
import dashboardStyles from '../../../styles/dashboardStyles';
import AppButton from '../../../components/AppButton';
import ConfirmDialog from '../../../components/ConfirmDialog';
import ThemePopup from '../../../components/ThemePopup';
import UniversalDateField, { formatDisplayDate } from '../../../components/UniversalDateField';
import CustomerSearchSelect from '../components/CustomerSearchSelect';
import WorkOrderStatusBadge from '../components/WorkOrderStatusBadge';
import usePermissions from '../../../permissions/usePermissions';
import { deleteWorkOrder, listWorkOrders } from '../services/workOrderService';
import { WORK_ORDER_STATUS_OPTIONS } from '../validations/workOrderValidation';
import workOrderStyles from '../workOrderStyles';

const COLUMNS = [
  ['id', 'WO ID', 68],
  ['work_order_customer_name', 'Customer Name', 150],
  ['certificate_customer_name', 'Certificate Customer', 150],
  ['billing_customer_name', 'Billing Customer', 150],
  ['vo_number', 'V.O. No.', 105],
  ['challan_number', 'Challan No.', 110],
  ['challan_date', 'Challan Date', 105],
  ['receipt_date', 'Receipt Date', 105],
  ['quantity', 'Qty', 58],
  ['equipment_count', 'Equip.', 64],
  ['received_by', 'Received By', 110],
  ['status', 'Status', 105],
];

const PAGE_SIZE_OPTIONS = [20, 50, 100];

export default function WorkOrderList({
  session,
  onSessionUpdate,
  onBack,
  onAdd,
  onView,
  onEdit,
  onUnauthorized,
  initialNotice = '',
  onClearNotice,
}) {
  const { can, refreshPermissions } = usePermissions();
  const canCreate = can('work_orders', 'create_work_order');
  const canEdit = can('work_orders', 'update_work_order');
  const canDelete = can('work_orders', 'delete_work_order');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [challanDate, setChallanDate] = useState('');
  const [receiptDate, setReceiptDate] = useState('');
  const [isActiveFilter, setIsActiveFilter] = useState('true');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [records, setRecords] = useState([]);
  const [count, setCount] = useState(0);
  const [next, setNext] = useState(null);
  const [previous, setPrevious] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [popupMessage, setPopupMessage] = useState(initialNotice || '');

  const [pendingDelete, setPendingDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (initialNotice) {
      setPopupMessage(initialNotice);
      if (onClearNotice) onClearNotice();
    }
  }, [initialNotice]);

  const load = async (overrides = {}) => {
    setIsLoading(true);
    setListError('');
    try {
      const params = {
        search: overrides.search ?? search,
        status: overrides.status ?? statusFilter,
        customer: overrides.customer !== undefined ? overrides.customer : selectedCustomer?.id,
        challan_date: overrides.challanDate ?? challanDate,
        receipt_date: overrides.receiptDate ?? receiptDate,
        is_active: overrides.isActive ?? isActiveFilter,
        page: overrides.page ?? page,
        page_size: overrides.pageSize ?? pageSize,
      };
      const payload = await listWorkOrders(session, params, onSessionUpdate);
      setRecords(Array.isArray(payload?.results) ? payload.results : []);
      setCount(typeof payload?.count === 'number' ? payload.count : 0);
      setNext(payload?.next ?? null);
      setPrevious(payload?.previous ?? null);
    } catch (error) {
      setListError(error?.message || 'Unable to load work orders.');
      if (error?.status === 401 && onUnauthorized) onUnauthorized();
      if (error?.status === 403) refreshPermissions();
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [page, pageSize, statusFilter, isActiveFilter]);

  const applyFilters = () => {
    setPage(1);
    if (page === 1) load({ page: 1 });
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setSelectedCustomer(null);
    setChallanDate('');
    setReceiptDate('');
    setIsActiveFilter('true');
    setPage(1);
    setPageSize(20);
    load({
      search: '',
      status: '',
      customer: '',
      challanDate: '',
      receiptDate: '',
      isActive: 'true',
      page: 1,
      pageSize: 20,
    });
  };

  const confirmDelete = async () => {
    if (!pendingDelete || isDeleting || !canDelete) return;
    setIsDeleting(true);
    setListError('');
    try {
      await deleteWorkOrder(session, pendingDelete.id, onSessionUpdate);
      const deletedId = pendingDelete.id;
      setPendingDelete(null);
      setPopupMessage(`Work Order #${deletedId} deleted successfully.`);
      await load();
    } catch (error) {
      setPendingDelete(null);
      setListError(error?.message || 'Unable to delete work order.');
      if (error?.status === 401 && onUnauthorized) onUnauthorized();
      if (error?.status === 403) refreshPermissions();
    } finally {
      setIsDeleting(false);
    }
  };

  const actionColWidth = canDelete ? 250 : canEdit ? 175 : 95;
  const tableMinWidth = COLUMNS.reduce((total, [, , width]) => total + width, 0) + actionColWidth;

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
        <Text style={dashboardStyles.screenTitle}>Work Order Management</Text>
      </View>

      <View style={workOrderStyles.listHeaderBar}>
        <Text style={workOrderStyles.listHeaderMeta}>
          Manage calibration work orders, equipment entries, and lifecycle status
        </Text>
        {canCreate ? (
          <AppButton
            label="Add New Work Order"
            icon="plus"
            onPress={onAdd}
            style={workOrderStyles.addButton}
          />
        ) : null}
      </View>

      <View style={[workOrderStyles.filterPanelCard, { zIndex: 20 }]}>
        <View style={workOrderStyles.filterRowTop}>
          <View style={workOrderStyles.filterColSearch}>
            <View style={workOrderStyles.filterFieldLabelRow}>
              <Text style={workOrderStyles.filterFieldLabel}>General Search</Text>
            </View>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search customer, V.O., challan…"
              placeholderTextColor="#94a8b5"
              onSubmitEditing={applyFilters}
              style={workOrderStyles.filterTextInput}
            />
          </View>

          <View style={workOrderStyles.filterColDate}>
            <View style={workOrderStyles.filterFieldLabelRow}>
              <Text style={workOrderStyles.filterFieldLabel}>Challan Date</Text>
              {challanDate ? (
                <Pressable accessibilityRole="button" onPress={() => setChallanDate('')}>
                  <Text style={workOrderStyles.clearLinkText}>Clear</Text>
                </Pressable>
              ) : null}
            </View>
            <UniversalDateField
              value={challanDate}
              onChange={setChallanDate}
              label={undefined}
              required={false}
            />
          </View>

          <View style={workOrderStyles.filterColDate}>
            <View style={workOrderStyles.filterFieldLabelRow}>
              <Text style={workOrderStyles.filterFieldLabel}>Receipt Date</Text>
              {receiptDate ? (
                <Pressable accessibilityRole="button" onPress={() => setReceiptDate('')}>
                  <Text style={workOrderStyles.clearLinkText}>Clear</Text>
                </Pressable>
              ) : null}
            </View>
            <UniversalDateField
              value={receiptDate}
              onChange={setReceiptDate}
              label={undefined}
              required={false}
            />
          </View>
        </View>

        <View style={{ zIndex: 30 }}>
          <View style={workOrderStyles.filterFieldLabelRow}>
            <Text style={workOrderStyles.filterFieldLabel}>Filter by Customer</Text>
          </View>
          <CustomerSearchSelect
            session={session}
            onSessionUpdate={onSessionUpdate}
            onUnauthorized={onUnauthorized}
            selectedCustomer={selectedCustomer}
            onSelect={setSelectedCustomer}
            label=""
            placeholder="Search customer to filter…"
            required={false}
          />
        </View>

        <View style={workOrderStyles.filterControlsRow}>
          <View style={workOrderStyles.filterGroup}>
            <Text style={workOrderStyles.filterFieldLabel}>Work Order Status</Text>
            <View style={workOrderStyles.filterPillGroup}>
              {[{ value: '', label: 'All Statuses' }, ...WORK_ORDER_STATUS_OPTIONS].map((option) => {
                const selected = statusFilter === option.value;
                return (
                  <Pressable
                    key={option.value || 'all'}
                    accessibilityRole="button"
                    onPress={() => {
                      setPage(1);
                      setStatusFilter(option.value);
                    }}
                    style={[
                      workOrderStyles.filterPill,
                      selected && workOrderStyles.filterPillSelected,
                    ]}
                  >
                    <Text
                      style={[
                        workOrderStyles.filterPillText,
                        selected && workOrderStyles.filterPillTextSelected,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={workOrderStyles.filterGroup}>
            <Text style={workOrderStyles.filterFieldLabel}>Active Status</Text>
            <View style={workOrderStyles.filterPillGroup}>
              {[
                ['true', 'Active'],
                ['false', 'Inactive'],
                ['all', 'All'],
              ].map(([value, label]) => {
                const selected = isActiveFilter === value;
                return (
                  <Pressable
                    key={value}
                    accessibilityRole="button"
                    onPress={() => {
                      setPage(1);
                      setIsActiveFilter(value);
                    }}
                    style={[
                      workOrderStyles.filterPill,
                      selected && workOrderStyles.filterPillSelected,
                    ]}
                  >
                    <Text
                      style={[
                        workOrderStyles.filterPillText,
                        selected && workOrderStyles.filterPillTextSelected,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={workOrderStyles.filterGroup}>
            <Text style={workOrderStyles.filterFieldLabel}>Page Size</Text>
            <View style={workOrderStyles.filterPillGroup}>
              {PAGE_SIZE_OPTIONS.map((size) => {
                const selected = pageSize === size;
                return (
                  <Pressable
                    key={size}
                    accessibilityRole="button"
                    onPress={() => {
                      setPage(1);
                      setPageSize(size);
                    }}
                    style={[
                      workOrderStyles.filterPill,
                      { minWidth: 52, paddingHorizontal: 12 },
                      selected && workOrderStyles.filterPillSelected,
                    ]}
                  >
                    <Text
                      style={[
                        workOrderStyles.filterPillText,
                        selected && workOrderStyles.filterPillTextSelected,
                      ]}
                    >
                      {size}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        <View style={workOrderStyles.filterFooterRow}>
          <AppButton
            label="Clear"
            variant="outline"
            onPress={clearFilters}
            style={workOrderStyles.filterActionButton}
          />
          <AppButton
            label="Search"
            icon="search"
            onPress={applyFilters}
            style={workOrderStyles.filterActionButton}
          />
        </View>
      </View>

      {listError ? (
        <Text accessibilityRole="alert" style={dashboardStyles.formError}>{listError}</Text>
      ) : null}

      <View style={dashboardStyles.tableMeta}>
        <Text style={dashboardStyles.tableMetaText}>
          Total work orders: {count} (Showing {records.length} on page {page})
        </Text>
      </View>

      {isLoading ? (
        <View style={dashboardStyles.profileState}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={dashboardStyles.profileStateText}>Loading work orders…</Text>
        </View>
      ) : records.length === 0 ? (
        <View style={dashboardStyles.profileState}>
          <Text style={dashboardStyles.profileStateText}>No work orders found.</Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator
          contentContainerStyle={workOrderStyles.tableScrollContent}
        >
          <View style={[workOrderStyles.workOrderTable, { minWidth: tableMinWidth }]}>
            <View style={[dashboardStyles.tableRow, dashboardStyles.tableHeader]}>
              {COLUMNS.map(([key, label, width]) => (
                <Text
                  key={key}
                  style={[dashboardStyles.tableCell, dashboardStyles.tableHeaderCell, { width }]}
                >
                  {label}
                </Text>
              ))}
              <Text
                style={[
                  dashboardStyles.tableCell,
                  dashboardStyles.tableHeaderCell,
                  { width: actionColWidth },
                ]}
              >
                Actions
              </Text>
            </View>

            {records.map((record) => (
              <Pressable
                key={record.id}
                onPress={() => onView(record.id)}
                style={dashboardStyles.tableRow}
              >
                {COLUMNS.map(([key, _label, width]) => (
                  <View
                    key={key}
                    style={[dashboardStyles.tableCell, { width, justifyContent: 'center' }]}
                  >
                    {key === 'status' ? (
                      <WorkOrderStatusBadge status={record.status} />
                    ) : key === 'challan_date' || key === 'receipt_date' ? (
                      <Text style={dashboardStyles.tableText}>
                        {record[key] ? formatDisplayDate(record[key]) || record[key] : '-'}
                      </Text>
                    ) : (
                      <Text numberOfLines={2} style={dashboardStyles.tableText}>
                        {record[key] ?? '-'}
                      </Text>
                    )}
                  </View>
                ))}

                <View
                  style={[
                    dashboardStyles.tableCell,
                    { width: actionColWidth, justifyContent: 'center' },
                  ]}
                >
                  <View style={workOrderStyles.actionRowInline}>
                    <AppButton
                      label="View"
                      variant="outline"
                      style={[workOrderStyles.compactButton, { alignSelf: 'auto' }]}
                      onPress={() => onView(record.id)}
                    />
                    {canEdit && record.is_active !== false ? (
                      <AppButton
                        label="Edit"
                        variant="outline"
                        style={[workOrderStyles.compactButton, { alignSelf: 'auto' }]}
                        onPress={() => onEdit(record.id)}
                      />
                    ) : null}
                    {canDelete && record.is_active !== false ? (
                      <AppButton
                        label="Delete"
                        variant="danger"
                        style={[workOrderStyles.compactButton, { alignSelf: 'auto' }]}
                        onPress={() => setPendingDelete(record)}
                      />
                    ) : null}
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}

      <View style={dashboardStyles.pagination}>
        <AppButton
          label="Previous"
          variant="outline"
          disabled={!previous || isLoading}
          onPress={() => setPage((current) => Math.max(1, current - 1))}
        />
        <Text style={dashboardStyles.pageText}>Page {page}</Text>
        <AppButton
          label="Next"
          variant="outline"
          disabled={!next || isLoading}
          onPress={() => setPage((current) => current + 1)}
        />
      </View>

      <ConfirmDialog
        visible={Boolean(pendingDelete)}
        title="Delete Work Order?"
        message={`Are you sure you want to deactivate Work Order #${pendingDelete?.id}${pendingDelete?.work_order_customer_name ? ` for ${pendingDelete.work_order_customer_name}` : ''}? This is a soft deletion and preserves historical records.`}
        confirmLabel="Delete"
        destructive
        isLoading={isDeleting}
        onCancel={() => setPendingDelete(null)}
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
