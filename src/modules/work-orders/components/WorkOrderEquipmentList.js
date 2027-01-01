import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import theme from '../../../constants/theme';
import dashboardStyles from '../../../styles/dashboardStyles';
import AppButton from '../../../components/AppButton';
import ConfirmDialog from '../../../components/ConfirmDialog';
import { formatDisplayDate } from '../../../components/UniversalDateField';
import {
  createWorkOrderEquipment,
  deleteWorkOrderEquipment,
  listWorkOrderEquipment,
  patchWorkOrderEquipment,
} from '../services/workOrderService';
import {
  createEmptyEquipmentItem,
  equipmentRecordToForm,
  mapMasterEquipmentToForm,
  parseEquipmentApiErrors,
  serializeEquipmentItem,
  validateEquipmentItem,
} from '../validations/workOrderEquipmentValidation';
import WorkOrderEquipmentForm from './WorkOrderEquipmentForm';
import usePermissions from '../../../permissions/usePermissions';
import workOrderStyles from '../workOrderStyles';

const EQUIPMENT_DETAIL_FIELDS = [
  ['equipment_certificate_name', 'Certificate Equipment Name'],
  ['equipment_reference_code', 'Reference Code'],
  ['equipment_name', 'Equipment Name'],
  ['master_equipment', 'Master Equipment ID'],
  ['range_size_capacity', 'Range / Size / Capacity'],
  ['least_count_step', 'L.C. / Step'],
  ['range_tolerance_details', 'Range / Tolerance Details'],
  ['least_count_step_details', 'L.C. / Step Details'],
  ['grade_accuracy', 'Grade / Accuracy'],
  ['measurement_uncertainty', 'Measurement Uncertainty'],
  ['quantity', 'Quantity'],
  ['id_number', 'ID Number'],
  ['serial_number', 'Serial Number'],
  ['make_model', 'Make / Model'],
  ['work_order_number', 'Work Order Number'],
  ['calibration_requirement', 'Calibration Requirement'],
  ['frequency_months', 'Frequency (Months)'],
  ['delivery_commitment_date', 'Delivery Commitment Date'],
  ['part_number', 'Part Number'],
  ['part_name', 'Part Name'],
  ['drawing_number', 'Drawing Number'],
  ['department', 'Department'],
  ['condition_at_receipt', 'Condition at Receipt'],
  ['additional_information', 'Additional Information'],
  ['source_customer', 'Source Customer'],
];

const COLUMNS = [
  ['id', 'ID', 70],
  ['equipment_certificate_name', 'Certificate Name', 190],
  ['equipment_name', 'Equipment Name', 170],
  ['equipment_reference_code', 'Ref Code', 120],
  ['serial_number', 'Serial No.', 140],
  ['id_number', 'ID No.', 120],
  ['make_model', 'Make / Model', 150],
  ['range_size_capacity', 'Range / Size', 140],
  ['quantity', 'Qty', 70],
  ['delivery_commitment_date', 'Delivery Date', 130],
  ['department', 'Department', 130],
  ['is_active', 'Status', 100],
];

export default function WorkOrderEquipmentList({
  session,
  onSessionUpdate,
  onUnauthorized,
  workOrderId,
  workOrderStatus,
  workOrderActive,
  declaredQuantity,
  equipmentCount,
  onEquipmentChanged,
}) {
  const { can, refreshPermissions } = usePermissions();
  const canAdd = can('work_orders', 'add_equipment');
  const canEdit = can('work_orders', 'update_equipment');
  const canDelete = can('work_orders', 'delete_equipment');
  const normalizedStatus = String(workOrderStatus || '').toLowerCase();
  const canAddBasedOnLifecycle =
    canAdd &&
    workOrderActive !== false &&
    normalizedStatus !== 'completed' &&
    normalizedStatus !== 'cancelled' &&
    (typeof declaredQuantity !== 'number' || typeof equipmentCount !== 'number' || equipmentCount < declaredQuantity);

  const [search, setSearch] = useState('');
  const [isActiveFilter, setIsActiveFilter] = useState('true');
  const [page, setPage] = useState(1);
  const [records, setRecords] = useState([]);
  const [count, setCount] = useState(0);
  const [next, setNext] = useState(null);
  const [previous, setPrevious] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [expandedId, setExpandedId] = useState(null);
  const [editorMode, setEditorMode] = useState(null); // null | 'add' | 'edit'
  const [editingId, setEditingId] = useState(null);
  const [editorForm, setEditorForm] = useState(createEmptyEquipmentItem());
  const [editorSelectedMaster, setEditorSelectedMaster] = useState(null);
  const [editorErrors, setEditorErrors] = useState({});
  const [editorGeneralError, setEditorGeneralError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [pendingDelete, setPendingDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const load = async (overrides = {}) => {
    setIsLoading(true);
    setListError('');
    try {
      const payload = await listWorkOrderEquipment(
        session,
        workOrderId,
        {
          search: overrides.search ?? search,
          is_active: overrides.isActive ?? isActiveFilter,
          page: overrides.page ?? page,
          page_size: 20,
        },
        onSessionUpdate,
      );
      setRecords(Array.isArray(payload?.results) ? payload.results : []);
      setCount(typeof payload?.count === 'number' ? payload.count : 0);
      setNext(payload?.next ?? null);
      setPrevious(payload?.previous ?? null);
    } catch (error) {
      setListError(error?.message || 'Unable to load equipment entries.');
      if (error?.status === 401 && onUnauthorized) onUnauthorized();
      if (error?.status === 403) refreshPermissions();
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [workOrderId, page, isActiveFilter]);

  const openAddForm = () => {
    if (!canAdd) return;
    setEditorMode('add');
    setEditingId(null);
    setEditorForm(createEmptyEquipmentItem());
    setEditorSelectedMaster(null);
    setEditorErrors({});
    setEditorGeneralError('');
    setSuccessMessage('');
  };

  const openEditForm = (record) => {
    if (!canEdit) return;
    setEditorMode('edit');
    setEditingId(record.id);
    setEditorForm(equipmentRecordToForm(record));
    setEditorSelectedMaster(
      record.master_equipment
        ? {
            id: record.master_equipment,
            equipment_name: record.equipment_name || `Master Equipment #${record.master_equipment}`,
            equipment_id_number: record.id_number || '',
            model_type_make_year: record.make_model || '',
            range_size: record.range_size_capacity || '',
          }
        : null,
    );
    setEditorErrors({});
    setEditorGeneralError('');
    setSuccessMessage('');
  };

  const closeEditor = () => {
    setEditorMode(null);
    setEditingId(null);
    setEditorErrors({});
    setEditorGeneralError('');
  };

  const handleSelectMaster = (equipment) => {
    setEditorSelectedMaster(equipment);
    setEditorErrors((prev) => ({ ...prev, master_equipment: undefined }));
    setEditorGeneralError('');
    if (equipment) {
      const mapped = mapMasterEquipmentToForm(equipment);
      setEditorForm((prev) => ({ ...prev, ...mapped }));
    } else {
      setEditorForm((prev) => ({ ...prev, master_equipment: null }));
    }
  };

  const handleChangeField = (key, value) => {
    setEditorForm((prev) => ({ ...prev, [key]: value }));
    setEditorErrors((prev) => ({ ...prev, [key]: undefined }));
    setEditorGeneralError('');
  };

  const handleSaveEquipment = async () => {
    if (isSaving) return;
    const requiredAction = editorMode === 'add' ? 'add_equipment' : 'update_equipment';
    if (!can('work_orders', requiredAction)) {
      setEditorGeneralError('You do not have permission to perform this action.');
      return;
    }
    const validationErrors = validateEquipmentItem(editorForm);
    setEditorErrors(validationErrors);
    setEditorGeneralError('');
    if (Object.keys(validationErrors).length > 0) return;

    const payload = serializeEquipmentItem(editorForm);
    setIsSaving(true);
    try {
      if (editorMode === 'add') {
        await createWorkOrderEquipment(session, workOrderId, payload, onSessionUpdate);
        setSuccessMessage('Equipment entry added successfully.');
      } else {
        await patchWorkOrderEquipment(session, workOrderId, editingId, payload, onSessionUpdate);
        setSuccessMessage('Equipment entry updated successfully.');
      }
      closeEditor();
      await load();
      if (onEquipmentChanged) onEquipmentChanged();
    } catch (error) {
      if (error?.status === 401 && onUnauthorized) {
        onUnauthorized();
        return;
      }
      if (error?.status === 400 && error?.payload) {
        const parsed = parseEquipmentApiErrors(error.payload);
        setEditorErrors(parsed.fieldErrors);
        setEditorGeneralError(
          parsed.generalErrors.join(' ') ||
            (Object.keys(parsed.fieldErrors).length ? '' : error.message),
        );
      } else {
        setEditorGeneralError(error?.message || 'Unable to save equipment entry.');
        if (error?.status === 403) refreshPermissions();
      }
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete || isDeleting || !canDelete) return;
    setIsDeleting(true);
    setListError('');
    try {
      await deleteWorkOrderEquipment(session, workOrderId, pendingDelete.id, onSessionUpdate);
      setPendingDelete(null);
      if (expandedId === pendingDelete.id) setExpandedId(null);
      setSuccessMessage('Equipment entry removed successfully.');
      await load();
      if (onEquipmentChanged) onEquipmentChanged();
    } catch (error) {
      setPendingDelete(null);
      setListError(error?.message || 'Unable to delete equipment entry.');
      if (error?.status === 401 && onUnauthorized) onUnauthorized();
      if (error?.status === 403) refreshPermissions();
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSearch = () => {
    setPage(1);
    if (page === 1) load({ page: 1 });
  };

  const handleClear = () => {
    setSearch('');
    setIsActiveFilter('true');
    setPage(1);
    load({ search: '', isActive: 'true', page: 1 });
  };

  return (
    <View style={workOrderStyles.sectionCard}>
      <View style={workOrderStyles.sectionHeaderRow}>
        <View>
          <Text style={workOrderStyles.sectionTitle}>Equipment Entries</Text>
          <Text style={workOrderStyles.sectionSubtitle}>
            Active count: {equipmentCount ?? count} / Declared quantity: {declaredQuantity ?? '-'}
          </Text>
        </View>
        {canAdd && !editorMode ? (
          <AppButton
            label="Add Equipment Entry"
            icon="plus"
            disabled={!canAddBasedOnLifecycle}
            onPress={openAddForm}
          />
        ) : null}
      </View>

      {canAdd && !canAddBasedOnLifecycle && !editorMode ? (
        <Text style={workOrderStyles.infoBanner}>
          {workOrderActive === false
            ? 'Adding equipment is disabled because this Work Order is inactive.'
            : normalizedStatus === 'completed' || normalizedStatus === 'cancelled'
              ? `Adding equipment is disabled when Work Order status is ${normalizedStatus}.`
              : `Equipment limit reached (${equipmentCount} / ${declaredQuantity}).`}
        </Text>
      ) : null}

      {successMessage ? <Text style={workOrderStyles.successBanner}>{successMessage}</Text> : null}
      {listError ? <Text accessibilityRole="alert" style={dashboardStyles.formError}>{listError}</Text> : null}

      {editorMode ? (
        <View style={{ marginBottom: 18 }}>
          <WorkOrderEquipmentForm
            session={session}
            onSessionUpdate={onSessionUpdate}
            onUnauthorized={onUnauthorized}
            title={editorMode === 'add' ? 'Add New Equipment Entry' : `Edit Equipment Entry #${editingId}`}
            item={editorForm}
            selectedEquipment={editorSelectedMaster}
            errors={editorErrors}
            generalError={editorGeneralError}
            onSelectMasterEquipment={handleSelectMaster}
            onChangeField={handleChangeField}
            collapsible={false}
            disabled={isSaving}
            zIndex={30}
          />
          <View style={dashboardStyles.formActions}>
            <AppButton label="Cancel" variant="outline" onPress={closeEditor} disabled={isSaving} />
            <AppButton
              label={editorMode === 'add' ? 'Add Equipment' : 'Save Changes'}
              icon={editorMode === 'add' ? 'plus' : 'save'}
              onPress={handleSaveEquipment}
              loading={isSaving}
            />
          </View>
        </View>
      ) : null}

      <View style={[dashboardStyles.filterPanel, { marginBottom: 12 }]}>
        <View style={dashboardStyles.filterGrid}>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search equipment entries…"
            placeholderTextColor="#94a8b5"
            style={dashboardStyles.filterInput}
          />
          <View style={dashboardStyles.statusFilters}>
            {[
              ['true', 'Active'],
              ['false', 'Inactive'],
              ['all', 'All'],
            ].map(([value, label]) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                onPress={() => {
                  setPage(1);
                  setIsActiveFilter(value);
                }}
                style={[
                  dashboardStyles.statusFilter,
                  isActiveFilter === value && dashboardStyles.statusFilterSelected,
                ]}
              >
                <Text
                  style={[
                    dashboardStyles.statusFilterText,
                    isActiveFilter === value && dashboardStyles.statusFilterTextSelected,
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={dashboardStyles.filterActions}>
          <AppButton label="Search" icon="search" variant="outline" onPress={handleSearch} />
          <AppButton label="Clear" variant="outline" onPress={handleClear} />
        </View>
      </View>

      <View style={dashboardStyles.tableMeta}>
        <Text style={dashboardStyles.tableMetaText}>Showing {records.length} of {count} equipment entries</Text>
      </View>

      {isLoading ? (
        <View style={dashboardStyles.profileState}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={dashboardStyles.profileStateText}>Loading equipment entries…</Text>
        </View>
      ) : records.length === 0 ? (
        <View style={[dashboardStyles.profileState, { minHeight: 120 }]}>
          <Text style={dashboardStyles.profileStateText}>No equipment entries found.</Text>
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={workOrderStyles.equipmentTable}>
            <View style={[dashboardStyles.tableRow, dashboardStyles.tableHeader]}>
              {COLUMNS.map(([key, label, width]) => (
                <Text key={key} style={[dashboardStyles.tableCell, dashboardStyles.tableHeaderCell, { width }]}>
                  {label}
                </Text>
              ))}
              <Text style={[dashboardStyles.tableCell, dashboardStyles.tableHeaderCell, { width: canDelete ? 260 : canEdit ? 180 : 100 }]}>
                Actions
              </Text>
            </View>
            {records.map((record) => {
              const isExpanded = expandedId === record.id;
              return (
                <View key={record.id}>
                  <View style={dashboardStyles.tableRow}>
                    {COLUMNS.map(([key, _label, width]) => (
                      <View key={key} style={[dashboardStyles.tableCell, { width, justifyContent: 'center' }]}>
                        {key === 'is_active' ? (
                          <Text
                            style={[
                              dashboardStyles.statusBadge,
                              record.is_active ? dashboardStyles.statusActive : dashboardStyles.statusInactive,
                            ]}
                          >
                            {record.is_active ? 'Active' : 'Inactive'}
                          </Text>
                        ) : key === 'delivery_commitment_date' ? (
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
                        {
                          width: canDelete ? 260 : canEdit ? 180 : 100,
                          justifyContent: 'center',
                        },
                      ]}
                    >
                      <View style={workOrderStyles.actionRowInline}>
                        <AppButton
                          label={isExpanded ? 'Hide' : 'View'}
                          variant="outline"
                          style={workOrderStyles.compactButton}
                          onPress={() => setExpandedId(isExpanded ? null : record.id)}
                        />
                        {canEdit && record.is_active !== false ? (
                          <AppButton
                            label="Edit"
                            variant="outline"
                            style={workOrderStyles.compactButton}
                            onPress={() => openEditForm(record)}
                          />
                        ) : null}
                        {canDelete && record.is_active !== false ? (
                          <AppButton
                            label="Delete"
                            variant="danger"
                            style={workOrderStyles.compactButton}
                            onPress={() => setPendingDelete(record)}
                          />
                        ) : null}
                      </View>
                    </View>
                  </View>
                  {isExpanded ? (
                    <View style={{ padding: 16, backgroundColor: '#f6fbfd', borderBottomWidth: 1, borderBottomColor: theme.colors.border }}>
                      <Text style={workOrderStyles.referenceTitle}>Equipment Entry #{record.id} – Full Details</Text>
                      <View style={workOrderStyles.referenceGrid}>
                        {EQUIPMENT_DETAIL_FIELDS.map(([key, label]) => (
                          <View key={key} style={[workOrderStyles.referenceItem, { minWidth: 210 }]}>
                            <Text style={workOrderStyles.referenceLabel}>{label}</Text>
                            <Text selectable style={workOrderStyles.referenceValue}>
                              {key === 'delivery_commitment_date' && record[key]
                                ? formatDisplayDate(record[key]) || record[key]
                                : record[key] ?? '-'}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}
                </View>
              );
            })}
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
        title="Delete equipment entry?"
        message={`Are you sure you want to deactivate equipment entry #${pendingDelete?.id}${pendingDelete?.equipment_name ? ` (${pendingDelete.equipment_name})` : ''}?`}
        confirmLabel="Delete"
        destructive
        isLoading={isDeleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </View>
  );
}
