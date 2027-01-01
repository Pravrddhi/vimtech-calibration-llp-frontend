import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../constants/theme';
import dashboardStyles from '../styles/dashboardStyles';
import { deleteCustomer, getCustomer } from '../services/customer';
import AppButton from './AppButton';
import ThemePopup from './ThemePopup';
import ConfirmDialog from './ConfirmDialog';
import Can from '../permissions/Can';
import usePermissions from '../permissions/usePermissions';

const FIELDS = [
  ['id', 'Customer ID'],
  ['customer_identification', 'Customer Identification'],
  ['customer_name', 'Customer Name'],
  ['address_line_1', 'Address (1st Line)'],
  ['address_line_2', 'Address (2nd Line)'],
  ['city', 'City'],
  ['pin_code', 'Pin Code'],
  ['state', 'State'],
  ['country', 'Country'],
  ['gst_number', 'GST Number'],
  ['state_code', 'State Code'],
  ['contact_person_name', 'Contact Person'],
  ['contact_number', 'Contact Number'],
  ['email', 'Email'],
  ['po_number', 'PO Number'],
];

export default function CustomerMasterDetails({ session, customerId, onSessionUpdate, onBack, onEdit, onUnauthorized }) {
  const [record, setRecord] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [popupMessage, setPopupMessage] = useState('');
  const [isAction, setIsAction] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const { can, refreshPermissions } = usePermissions();

  useEffect(() => {
    let mounted = true;
    getCustomer(session, customerId, onSessionUpdate)
      .then((payload) => mounted && setRecord(payload))
      .catch((error) => {
        if (!mounted) return;
        setPopupMessage(error.message);
        if (error.status === 401) onUnauthorized();
        if (error.status === 403) refreshPermissions();
      })
      .finally(() => mounted && setIsLoading(false));
    return () => { mounted = false; };
  }, [customerId]);

  const removeRecord = () => {
    if (!can('customer_master', 'delete_customer')) return;
    setIsConfirmingDelete(true);
  };

  const confirmDelete = async () => {
    if (isAction || !can('customer_master', 'delete_customer')) return;
    setIsAction(true);
    try {
      await deleteCustomer(session, customerId, onSessionUpdate);
      setIsConfirmingDelete(false);
      setPopupMessage('Customer deactivated successfully.');
      setTimeout(onBack, 400);
    } catch (error) {
      setIsConfirmingDelete(false);
      setPopupMessage(error.status === 403 ? 'Access denied.' : error.message);
      if (error.status === 401) onUnauthorized();
      if (error.status === 403) refreshPermissions();
    } finally {
      setIsAction(false);
    }
  };

  return (
    <View style={dashboardStyles.screen}>
      <View style={dashboardStyles.screenHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={dashboardStyles.backButton}>
          <Feather name="arrow-left" size={22} color={theme.colors.primaryDark} />
        </Pressable>
        <Text style={dashboardStyles.screenTitle}>Customer Details</Text>
      </View>
      {isLoading ? (
        <View style={dashboardStyles.profileState}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : !record ? (
        <View style={dashboardStyles.profileState}>
          <Text style={dashboardStyles.profileStateText}>Customer not found.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
          <View style={dashboardStyles.detailsSection}>
            {FIELDS.map(([key, label]) => (
              <View key={key} style={dashboardStyles.profileRow}>
                <Text style={dashboardStyles.profileLabel}>{label}</Text>
                <Text selectable style={dashboardStyles.profileValue}>{record[key] ?? '-'}</Text>
              </View>
            ))}
            <View style={dashboardStyles.profileRow}>
              <Text style={dashboardStyles.profileLabel}>Status</Text>
              <Text style={[dashboardStyles.statusBadge, record.is_active ? dashboardStyles.statusActive : dashboardStyles.statusInactive]}>
                {record.is_active ? 'Active' : 'Inactive'}
              </Text>
            </View>
            {['created_by', 'updated_by', 'created_at', 'updated_at'].map((key) => (
              <View key={key} style={dashboardStyles.profileRow}>
                <Text style={dashboardStyles.profileLabel}>{key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}</Text>
                <Text selectable style={dashboardStyles.profileValue}>{record[key] ?? '-'}</Text>
              </View>
            ))}
          </View>
          <Can module="customer_master" action="update_customer">
            <View style={dashboardStyles.formActions}>
              <AppButton label="Edit" icon="edit-2" variant="outline" onPress={onEdit} />
            </View>
          </Can>
          <Can module="customer_master" action="delete_customer">
            {record.is_active ? (
              <View style={dashboardStyles.formActions}>
                <AppButton label="Delete / Deactivate" icon="trash-2" variant="danger" onPress={removeRecord} disabled={isAction} />
              </View>
            ) : null}
          </Can>
        </ScrollView>
      )}
      <ConfirmDialog
        visible={isConfirmingDelete}
        title="Deactivate customer?"
        message="Are you sure you want to deactivate this customer record?"
        confirmLabel="Deactivate"
        destructive
        isLoading={isAction}
        onCancel={() => setIsConfirmingDelete(false)}
        onConfirm={confirmDelete}
      />
      <ThemePopup visible={Boolean(popupMessage)} message={popupMessage} onDismiss={() => setPopupMessage('')} />
    </View>
  );
}
