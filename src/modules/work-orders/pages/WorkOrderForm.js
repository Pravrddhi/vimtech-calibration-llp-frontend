import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../../../constants/theme';
import dashboardStyles from '../../../styles/dashboardStyles';
import AppButton from '../../../components/AppButton';
import ConfirmDialog from '../../../components/ConfirmDialog';
import { getCustomer } from '../../../services/customer';
import CustomerInformationForm from '../components/CustomerInformationForm';
import WorkOrderInformationForm from '../components/WorkOrderInformationForm';
import WorkOrderEquipmentForm from '../components/WorkOrderEquipmentForm';
import usePermissions from '../../../permissions/usePermissions';
import {
  createWorkOrder,
  getWorkOrder,
  patchWorkOrder,
} from '../services/workOrderService';
import {
  createEmptyEquipmentItem,
  isEquipmentItemDirty,
  mapMasterEquipmentToForm,
  serializeEquipmentItem,
} from '../validations/workOrderEquipmentValidation';
import {
  EMPTY_WORK_ORDER_FORM,
  mapCustomerToWorkOrderFields,
  parseWorkOrderApiErrors,
  validateWorkOrderForm,
} from '../validations/workOrderValidation';
import workOrderStyles from '../workOrderStyles';

function buildWorkOrderPayload(form) {
  const payload = {
    customer: Number(form.customer),
    certificate_customer_name: form.certificate_customer_name?.trim() || '',
    billing_customer_name: form.billing_customer_name?.trim() || '',
    work_order_customer_name: form.work_order_customer_name?.trim() || '',
    customer_address_line_1: form.customer_address_line_1?.trim() || '',
    customer_address_line_2: form.customer_address_line_2?.trim() || '',
    work_order_address_line_1: form.work_order_address_line_1?.trim() || '',
    work_order_address_line_2: form.work_order_address_line_2?.trim() || '',
    vo_number: form.vo_number?.trim() || '',
    challan_number: form.challan_number?.trim() || '',
    quantity: Number(form.quantity),
    received_by: form.received_by?.trim() || '',
    through_required_in_certificate: Boolean(form.through_required_in_certificate),
    remarks: form.remarks?.trim() || '',
    status: form.status,
  };

  if (form.challan_date) payload.challan_date = form.challan_date;
  else payload.challan_date = null;

  if (form.receipt_date) payload.receipt_date = form.receipt_date;
  else payload.receipt_date = null;

  return payload;
}

export default function WorkOrderForm({
  session,
  onSessionUpdate,
  workOrderId,
  onBack,
  onSaved,
  onUnauthorized,
}) {
  const { width } = useWindowDimensions();
  const isEdit = Boolean(workOrderId);
  const { can, refreshPermissions } = usePermissions();

  const [form, setForm] = useState({ ...EMPTY_WORK_ORDER_FORM });
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [equipmentItems, setEquipmentItems] = useState(
    isEdit ? [] : [createEmptyEquipmentItem()],
  );
  const [selectedMasterByIndex, setSelectedMasterByIndex] = useState({});
  const [existingEquipmentCount, setExistingEquipmentCount] = useState(0);

  const [fieldErrors, setFieldErrors] = useState({});
  const [equipmentErrors, setEquipmentErrors] = useState({});
  const [equipmentGeneralErrors, setEquipmentGeneralErrors] = useState({});
  const [formError, setFormError] = useState('');

  const [isLoading, setIsLoading] = useState(isEdit);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [pendingQuantityReduction, setPendingQuantityReduction] = useState(null);
  const [pendingCancelConfirm, setPendingCancelConfirm] = useState(false);
  const [pendingRemoveIndex, setPendingRemoveIndex] = useState(null);

  useEffect(() => {
    if (!isEdit) return;
    let mounted = true;
    setIsLoading(true);
    setFormError('');

    getWorkOrder(session, workOrderId, onSessionUpdate)
      .then(async (record) => {
        if (!mounted) return;
        setForm({
          customer: record.customer ?? null,
          certificate_customer_name: record.certificate_customer_name ?? '',
          billing_customer_name: record.billing_customer_name ?? '',
          customer_address_line_1: record.customer_address_line_1 ?? '',
          customer_address_line_2: record.customer_address_line_2 ?? '',
          work_order_customer_name: record.work_order_customer_name ?? '',
          work_order_address_line_1: record.work_order_address_line_1 ?? '',
          work_order_address_line_2: record.work_order_address_line_2 ?? '',
          vo_number: record.vo_number ?? '',
          challan_number: record.challan_number ?? '',
          challan_date: record.challan_date ?? '',
          receipt_date: record.receipt_date ?? '',
          quantity: record.quantity !== undefined && record.quantity !== null ? String(record.quantity) : '1',
          received_by: record.received_by ?? '',
          through_required_in_certificate: Boolean(record.through_required_in_certificate),
          remarks: record.remarks ?? '',
          status: record.status || 'open',
        });
        setExistingEquipmentCount(
          typeof record.equipment_count === 'number'
            ? record.equipment_count
            : Array.isArray(record.equipment_items)
              ? record.equipment_items.length
              : 0,
        );

        if (record.customer) {
          try {
            const customerRecord = await getCustomer(session, record.customer, onSessionUpdate);
            if (mounted && customerRecord) setSelectedCustomer(customerRecord);
          } catch {
            if (mounted) {
              setSelectedCustomer({
                id: record.customer,
                customer_name: record.work_order_customer_name || record.certificate_customer_name || `Customer #${record.customer}`,
              });
            }
          }
        }
      })
      .catch((error) => {
        if (!mounted) return;
        setFormError(error?.message || 'Unable to load work order.');
        if (error?.status === 401 && onUnauthorized) onUnauthorized();
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [workOrderId]);

  const handleSelectCustomer = (customer) => {
    setSelectedCustomer(customer);
    setFieldErrors((prev) => ({ ...prev, customer: undefined }));
    setFormError('');
    if (customer) {
      const mapped = mapCustomerToWorkOrderFields(customer);
      setForm((prev) => ({ ...prev, ...mapped }));
    } else {
      setForm((prev) => ({ ...prev, customer: null }));
    }
  };

  const handleChangeField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({
      ...prev,
      [key]: undefined,
      ...(key === 'status' || key === 'quantity' ? { equipment_count: undefined } : {}),
    }));
    setFormError('');
  };

  const applyQuantityResize = (nextQtyStr, nextItems) => {
    setForm((prev) => ({ ...prev, quantity: nextQtyStr }));
    setFieldErrors((prev) => ({ ...prev, quantity: undefined, equipment_count: undefined }));
    setFormError('');
    if (nextItems) {
      setEquipmentItems(nextItems);
      setSelectedMasterByIndex((prev) => {
        const next = {};
        for (let i = 0; i < nextItems.length; i += 1) {
          if (prev[i]) next[i] = prev[i];
        }
        return next;
      });
      setEquipmentErrors((prev) => {
        const next = {};
        for (let i = 0; i < nextItems.length; i += 1) {
          if (prev[i]) next[i] = prev[i];
        }
        return next;
      });
      setEquipmentGeneralErrors((prev) => {
        const next = {};
        for (let i = 0; i < nextItems.length; i += 1) {
          if (prev[i]) next[i] = prev[i];
        }
        return next;
      });
    }
  };

  const handleQuantityChange = (cleanedValue) => {
    if (isEdit) {
      handleChangeField('quantity', cleanedValue);
      return;
    }

    if (cleanedValue === '') {
      setForm((prev) => ({ ...prev, quantity: '' }));
      setFieldErrors((prev) => ({ ...prev, quantity: undefined, equipment_count: undefined }));
      return;
    }

    const parsed = Number(cleanedValue);
    if (!Number.isInteger(parsed) || parsed < 1) {
      setForm((prev) => ({ ...prev, quantity: cleanedValue }));
      return;
    }

    if (parsed > equipmentItems.length) {
      const additions = Array.from({ length: parsed - equipmentItems.length }, () =>
        createEmptyEquipmentItem(),
      );
      applyQuantityResize(cleanedValue, [...equipmentItems, ...additions]);
      return;
    }

    if (parsed < equipmentItems.length) {
      const formsToRemove = equipmentItems.slice(parsed);
      const dirtyIndices = [];
      formsToRemove.forEach((item, offset) => {
        if (isEquipmentItemDirty(item)) {
          dirtyIndices.push(parsed + offset + 1);
        }
      });

      if (dirtyIndices.length > 0) {
        setPendingQuantityReduction({
          nextQtyStr: cleanedValue,
          nextQty: parsed,
          dirtyIndices,
        });
        return;
      }

      applyQuantityResize(cleanedValue, equipmentItems.slice(0, parsed));
      return;
    }

    applyQuantityResize(cleanedValue, null);
  };

  const confirmQuantityReduction = () => {
    if (!pendingQuantityReduction) return;
    const { nextQtyStr, nextQty } = pendingQuantityReduction;
    setPendingQuantityReduction(null);
    applyQuantityResize(nextQtyStr, equipmentItems.slice(0, nextQty));
  };

  const handleAddEmptyEquipmentForm = () => {
    const declaredQty = Number(form.quantity);
    if (Number.isInteger(declaredQty) && equipmentItems.length >= declaredQty) return;
    setEquipmentItems((prev) => [...prev, createEmptyEquipmentItem()]);
    setFieldErrors((prev) => ({ ...prev, equipment_count: undefined }));
    setFormError('');
  };

  const performRemoveEquipmentForm = (index) => {
    setEquipmentItems((prev) => prev.filter((_, i) => i !== index));
    setSelectedMasterByIndex((prev) => {
      const next = {};
      Object.entries(prev).forEach(([key, val]) => {
        const k = Number(key);
        if (k < index) next[k] = val;
        else if (k > index) next[k - 1] = val;
      });
      return next;
    });
    setEquipmentErrors((prev) => {
      const next = {};
      Object.entries(prev).forEach(([key, val]) => {
        const k = Number(key);
        if (k < index) next[k] = val;
        else if (k > index) next[k - 1] = val;
      });
      return next;
    });
    setEquipmentGeneralErrors((prev) => {
      const next = {};
      Object.entries(prev).forEach(([key, val]) => {
        const k = Number(key);
        if (k < index) next[k] = val;
        else if (k > index) next[k - 1] = val;
      });
      return next;
    });
    setPendingRemoveIndex(null);
  };

  const requestRemoveEquipmentForm = (index) => {
    if (isEquipmentItemDirty(equipmentItems[index])) {
      setPendingRemoveIndex(index);
    } else {
      performRemoveEquipmentForm(index);
    }
  };

  const handleEquipmentMasterSelect = (index, masterEquipment) => {
    setSelectedMasterByIndex((prev) => {
      const next = { ...prev };
      if (masterEquipment) next[index] = masterEquipment;
      else delete next[index];
      return next;
    });
    setEquipmentErrors((prev) => ({
      ...prev,
      [index]: { ...(prev[index] || {}), master_equipment: undefined },
    }));
    setEquipmentGeneralErrors((prev) => ({ ...prev, [index]: '' }));

    if (masterEquipment) {
      const mapped = mapMasterEquipmentToForm(masterEquipment);
      setEquipmentItems((prev) =>
        prev.map((item, i) => (i === index ? { ...item, ...mapped } : item)),
      );
    } else {
      setEquipmentItems((prev) =>
        prev.map((item, i) => (i === index ? { ...item, master_equipment: null } : item)),
      );
    }
  };

  const handleEquipmentFieldChange = (index, key, value) => {
    setEquipmentItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
    );
    setEquipmentErrors((prev) => {
      const existing = prev[index];
      if (!existing || !existing[key]) return prev;
      const updated = { ...existing };
      delete updated[key];
      const nextAll = { ...prev };
      if (Object.keys(updated).length === 0) delete nextAll[index];
      else nextAll[index] = updated;
      return nextAll;
    });
    setEquipmentGeneralErrors((prev) => ({ ...prev, [index]: '' }));
    setFormError('');
  };

  const isDirty =
    Boolean(form.customer) ||
    Boolean(form.vo_number) ||
    Boolean(form.challan_number) ||
    Boolean(form.remarks) ||
    equipmentItems.some(isEquipmentItemDirty);

  const handleCancel = () => {
    if (!isDirty || isEdit) {
      onBack();
      return;
    }
    setPendingCancelConfirm(true);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    const requiredAction = isEdit ? 'update_work_order' : 'create_work_order';
    if (!can('work_orders', requiredAction)) {
      setFormError('You do not have permission to perform this action.');
      return;
    }

    const validation = validateWorkOrderForm(form, equipmentItems, {
      isEdit,
      existingEquipmentCount,
    });

    setFieldErrors(validation.fieldErrors);
    setEquipmentErrors(validation.equipmentErrors);
    setEquipmentGeneralErrors({});
    setFormError(validation.generalError);

    if (!validation.isValid) {
      return;
    }

    const basePayload = buildWorkOrderPayload(form);
    setIsSubmitting(true);

    try {
      if (isEdit) {
        const updated = await patchWorkOrder(session, workOrderId, basePayload, onSessionUpdate);
        if (onSaved) onSaved(updated, 'Work Order updated successfully.');
      } else {
        const createPayload = {
          ...basePayload,
          equipment_items: equipmentItems.map(serializeEquipmentItem),
        };
        const created = await createWorkOrder(session, createPayload, onSessionUpdate);
        if (onSaved) onSaved(created, 'Work Order created successfully.');
      }
    } catch (error) {
      if (error?.status === 401 && onUnauthorized) {
        onUnauthorized();
        return;
      }
      if (error?.status === 400 && error?.payload) {
        const parsed = parseWorkOrderApiErrors(error.payload);
        setFieldErrors(parsed.fieldErrors);
        setEquipmentErrors(parsed.equipmentErrors);
        setEquipmentGeneralErrors(parsed.equipmentGeneralErrors);
        setFormError(
          parsed.generalError ||
            (Object.keys(parsed.fieldErrors).length === 0 &&
            Object.keys(parsed.equipmentErrors).length === 0 &&
            Object.keys(parsed.equipmentGeneralErrors).length === 0
              ? error.message
              : ''),
        );
      } else {
        setFormError(error?.message || 'Unable to save work order.');
        if (error?.status === 403) refreshPermissions();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const declaredQty = Number(form.quantity);
  const canAddMoreForms =
    !isEdit &&
    form.status === 'draft' &&
    Number.isInteger(declaredQty) &&
    declaredQty >= 1 &&
    equipmentItems.length < declaredQty;

  return (
    <View style={dashboardStyles.screen}>
      <View style={dashboardStyles.screenHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={handleCancel}
          style={dashboardStyles.backButton}
        >
          <Feather name="arrow-left" size={22} color={theme.colors.primaryDark} />
        </Pressable>
        <Text style={dashboardStyles.screenTitle}>
          {isEdit ? `Edit Work Order #${workOrderId}` : 'Create New Work Order'}
        </Text>
      </View>

      {isLoading ? (
        <View style={dashboardStyles.profileState}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={dashboardStyles.profileStateText}>Loading work order…</Text>
        </View>
      ) : (
        <View style={[workOrderStyles.wrapper, width < 700 && dashboardStyles.customerFormCompact]}>
          {formError ? (
            <Text accessibilityRole="alert" style={dashboardStyles.formError}>
              {formError}
            </Text>
          ) : null}

          <CustomerInformationForm
            session={session}
            onSessionUpdate={onSessionUpdate}
            onUnauthorized={onUnauthorized}
            form={form}
            errors={fieldErrors}
            selectedCustomer={selectedCustomer}
            onSelectCustomer={handleSelectCustomer}
            onChangeField={handleChangeField}
            disabled={isSubmitting}
          />

          <WorkOrderInformationForm
            form={form}
            errors={fieldErrors}
            onChangeField={handleChangeField}
            onQuantityChange={handleQuantityChange}
            equipmentCount={isEdit ? existingEquipmentCount : equipmentItems.length}
            disabled={isSubmitting}
          />

          {isEdit ? (
            <Text style={workOrderStyles.infoBanner}>
              Equipment entries are managed individually on the Work Order Details page. Updating this Work Order will not modify or overwrite existing equipment entries.
            </Text>
          ) : (
            <View style={workOrderStyles.sectionCard}>
              <View style={workOrderStyles.sectionHeaderRow}>
                <View>
                  <Text style={workOrderStyles.sectionTitle}>Section C – Equipment Entries</Text>
                  <Text style={workOrderStyles.sectionSubtitle}>
                    {form.status === 'draft'
                      ? `Draft status allows up to ${Number.isInteger(declaredQty) && declaredQty > 0 ? declaredQty : 0} equipment entries.`
                      : `Status '${form.status}' requires exactly ${Number.isInteger(declaredQty) && declaredQty > 0 ? declaredQty : 0} equipment entries.`}
                  </Text>
                </View>
                <View style={workOrderStyles.actionRowInline}>
                  <View style={workOrderStyles.countChip}>
                    <Text style={workOrderStyles.countChipText}>
                      Forms: {equipmentItems.length} / {form.quantity || 0}
                    </Text>
                  </View>
                  {canAddMoreForms ? (
                    <AppButton
                      label="Add Equipment Form"
                      icon="plus"
                      variant="outline"
                      style={workOrderStyles.compactButton}
                      onPress={handleAddEmptyEquipmentForm}
                      disabled={isSubmitting}
                    />
                  ) : null}
                </View>
              </View>

              {fieldErrors.equipment_count ? (
                <Text accessibilityRole="alert" style={dashboardStyles.formError}>
                  {fieldErrors.equipment_count}
                </Text>
              ) : null}

              {equipmentItems.length === 0 ? (
                <Text style={workOrderStyles.warningBanner}>
                  No equipment entry forms added yet. Draft Work Orders may be saved with fewer entries than the declared quantity.
                </Text>
              ) : (
                equipmentItems.map((item, index) => (
                  <WorkOrderEquipmentForm
                    key={`eq-${index}`}
                    session={session}
                    onSessionUpdate={onSessionUpdate}
                    onUnauthorized={onUnauthorized}
                    title={`Equipment ${index + 1} of ${equipmentItems.length}`}
                    item={item}
                    selectedEquipment={selectedMasterByIndex[index] || null}
                    errors={equipmentErrors[index] || {}}
                    generalError={equipmentGeneralErrors[index] || ''}
                    onSelectMasterEquipment={(eq) => handleEquipmentMasterSelect(index, eq)}
                    onChangeField={(key, value) => handleEquipmentFieldChange(index, key, value)}
                    defaultExpanded={index === 0 || equipmentItems.length <= 2}
                    onRemove={
                      form.status === 'draft'
                        ? () => requestRemoveEquipmentForm(index)
                        : undefined
                    }
                    disabled={isSubmitting}
                    zIndex={Math.max(1, 20 - index)}
                  />
                ))
              )}
            </View>
          )}

          <View style={dashboardStyles.formActions}>
            <AppButton
              label="Cancel"
              variant="outline"
              onPress={handleCancel}
              disabled={isSubmitting}
            />
            <AppButton
              label={isEdit ? 'Save Work Order' : 'Create Work Order'}
              icon={isEdit ? 'save' : 'check'}
              onPress={handleSubmit}
              loading={isSubmitting}
            />
          </View>
        </View>
      )}

      <ConfirmDialog
        visible={Boolean(pendingQuantityReduction)}
        title="Remove entered equipment forms?"
        message={`Reducing quantity to ${pendingQuantityReduction?.nextQty} will remove Equipment ${pendingQuantityReduction?.dirtyIndices?.join(', ')}, which contain entered information. Do you want to discard those entries?`}
        confirmLabel="Discard & Reduce"
        destructive
        onCancel={() => setPendingQuantityReduction(null)}
        onConfirm={confirmQuantityReduction}
      />

      <ConfirmDialog
        visible={pendingRemoveIndex !== null}
        title="Remove equipment form?"
        message={`Equipment ${pendingRemoveIndex !== null ? pendingRemoveIndex + 1 : ''} contains entered information. Are you sure you want to remove it?`}
        confirmLabel="Remove"
        destructive
        onCancel={() => setPendingRemoveIndex(null)}
        onConfirm={() => performRemoveEquipmentForm(pendingRemoveIndex)}
      />

      <ConfirmDialog
        visible={pendingCancelConfirm}
        title="Discard changes?"
        message="Your entered Work Order information will be lost if you go back."
        confirmLabel="Discard"
        destructive
        onCancel={() => setPendingCancelConfirm(false)}
        onConfirm={() => {
          setPendingCancelConfirm(false);
          onBack();
        }}
      />
    </View>
  );
}
