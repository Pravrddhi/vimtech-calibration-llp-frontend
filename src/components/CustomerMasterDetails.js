import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../constants/theme';
import dashboardStyles from '../styles/dashboardStyles';
import { deleteCustomer, getCustomer, setCustomerStatus } from '../services/customer';
import AppButton from './AppButton';
import ThemePopup from './ThemePopup';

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
  const role = session?.user?.user_type;

  useEffect(() => {
    let mounted = true;
    getCustomer(session, customerId, onSessionUpdate)
      .then((payload) => mounted && setRecord(payload))
      .catch((error) => {
        if (!mounted) return;
        setPopupMessage(error.message);
        if (error.status === 401) onUnauthorized();
      })
      .finally(() => mounted && setIsLoading(false));
    return () => { mounted = false; };
  }, [customerId]);

  const changeStatus = () => {
    const nextActive = !record.is_active;
    Alert.alert(
      nextActive ? 'Activate customer?' : 'Deactivate customer?',
      nextActive ? 'Activate this customer?' : 'Are you sure you want to deactivate this customer?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: nextActive ? 'Activate' : 'Deactivate',
          style: nextActive ? 'default' : 'destructive',
          onPress: async () => {
            setIsAction(true);
            try {
              await setCustomerStatus(session, customerId, nextActive, onSessionUpdate);
              setRecord((current) => ({ ...current, is_active: nextActive }));
              setPopupMessage(nextActive ? 'Customer activated successfully.' : 'Customer deactivated successfully.');
            } catch (error) {
              setPopupMessage(error.status === 403 ? 'Access denied.' : error.message);
              if (error.status === 401) onUnauthorized();
            } finally {
              setIsAction(false);
            }
          },
        },
      ],
    );
  };

  const removeRecord = () => {
    Alert.alert('Delete customer?', 'Are you sure you want to deactivate this customer record?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setIsAction(true);
          try {
            await deleteCustomer(session, customerId, onSessionUpdate);
            setPopupMessage('Customer deleted successfully.');
            setTimeout(onBack, 400);
          } catch (error) {
            setPopupMessage(error.status === 403 ? 'Access denied.' : error.message);
            if (error.status === 401) onUnauthorized();
          } finally {
            setIsAction(false);
          }
        },
      },
    ]);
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
          {(role === 'admin' || role === 'technical_manager') ? (
            <View style={dashboardStyles.formActions}>
              <AppButton label="Edit" icon="edit-2" variant="outline" onPress={onEdit} />
            </View>
          ) : null}
          {role === 'admin' ? (
            <View style={dashboardStyles.formActions}>
              <AppButton
                label={record.is_active ? 'Deactivate' : 'Activate'}
                icon={record.is_active ? 'toggle-left' : 'toggle-right'}
                variant="outline"
                onPress={changeStatus}
                disabled={isAction}
              />
              <AppButton label="Delete" icon="trash-2" variant="danger" onPress={removeRecord} disabled={isAction} />
            </View>
          ) : null}
        </ScrollView>
      )}
      <ThemePopup visible={Boolean(popupMessage)} message={popupMessage} onDismiss={() => setPopupMessage('')} />
    </View>
  );
}
