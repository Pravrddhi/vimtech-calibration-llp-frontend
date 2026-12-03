import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View, ScrollView } from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../constants/theme';
import dashboardStyles from '../styles/dashboardStyles';
import { deleteEquipment, getEquipment, setEquipmentStatus } from '../services/masterEquipment';
import ThemePopup from './ThemePopup';

const SECTIONS = [
  ['Equipment Information', [
    ['id', 'S. No.'], ['equipment_name', 'Equipment Name'], ['equipment_id_number', 'Equipment ID / Serial No.'], ['model_type_make_year', 'Model / Type / Make / Year'],
  ]],
  ['Receipt and Service Information', [
    ['receipt_date', 'Receipt Date'], ['date_placed_in_service', 'Date Placed in Service'],
  ]],
  ['Measurement Information', [
    ['range_size', 'Range / Size'], ['least_count', 'Least Count'], ['declared_accuracy', 'Declared Accuracy'], ['measurement_uncertainty', 'Measurement Uncertainty'],
  ]],
  ['Calibration Information', [
    ['last_calibration_date', 'Last Calibration Date'], ['calibration_due_date', 'Calibration Due Date'], ['calibration_from', 'Calibration From'], ['calibration_certificate_number', 'Certificate Number'], ['calibrated_by', 'Calibrated By'],
  ]],
];

export default function MasterEquipmentDetails({ session, equipmentId, onSessionUpdate, onBack, onEdit, onUnauthorized }) {
  const [record, setRecord] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAction, setIsAction] = useState(false);
  const [popupMessage, setPopupMessage] = useState('');
  const role = session?.user?.user_type;

  const load = async () => {
    setIsLoading(true);
    try {
      setRecord(await getEquipment(session, equipmentId, onSessionUpdate));
    } catch (error) {
      setPopupMessage(error.message);
      if (error.status === 401) onUnauthorized();
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { load(); }, [equipmentId]);

  const changeStatus = () => {
    const nextActive = !record.is_active;
    const message = nextActive ? 'Activate this equipment?' : 'Are you sure you want to deactivate this equipment?';
    Alert.alert(nextActive ? 'Activate equipment?' : 'Deactivate equipment?', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: nextActive ? 'Activate' : 'Deactivate', style: nextActive ? 'default' : 'destructive', onPress: async () => {
        setIsAction(true);
        try {
          await setEquipmentStatus(session, equipmentId, nextActive, onSessionUpdate);
          setRecord((current) => ({ ...current, is_active: nextActive }));
          setPopupMessage(nextActive ? 'Equipment activated successfully.' : 'Equipment deactivated successfully.');
        } catch (error) {
          setPopupMessage(error.status === 403 ? 'Access denied.' : error.message);
          if (error.status === 401) onUnauthorized();
        } finally {
          setIsAction(false);
        }
      } },
    ]);
  };

  const deleteRecord = () => {
    Alert.alert('Delete equipment record?', 'Are you sure you want to deactivate this equipment record?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        setIsAction(true);
        try {
          await deleteEquipment(session, equipmentId, onSessionUpdate);
          setPopupMessage('Equipment record deleted successfully.');
          setTimeout(onBack, 400);
        } catch (error) {
          setPopupMessage(error.status === 403 ? 'Access denied.' : error.message);
          if (error.status === 401) onUnauthorized();
        } finally {
          setIsAction(false);
        }
      } },
    ]);
  };

  return (
    <View style={dashboardStyles.screen}>
      <View style={dashboardStyles.screenHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={dashboardStyles.backButton}>
          <Feather name="arrow-left" size={22} color={theme.colors.primaryDark} />
        </Pressable>
        <Text style={dashboardStyles.screenTitle}>Equipment Details</Text>
      </View>
      {isLoading ? (
        <View style={dashboardStyles.profileState}><ActivityIndicator size="large" color={theme.colors.primary} /></View>
      ) : !record ? (
        <View style={dashboardStyles.profileState}><Text style={dashboardStyles.profileStateText}>Equipment not found.</Text></View>
      ) : (
        <ScrollView style={{ width: '100%' }} contentContainerStyle={{ paddingBottom: 24 }}>
          {SECTIONS.map(([section, fields]) => (
            <View key={section} style={dashboardStyles.detailsSection}>
              <Text style={dashboardStyles.formSectionTitle}>{section}</Text>
              {fields.map(([key, label]) => (
                <View key={key} style={dashboardStyles.profileRow}>
                  <Text style={dashboardStyles.profileLabel}>{label}</Text>
                  <Text selectable style={dashboardStyles.profileValue}>{record[key] ?? '-'}</Text>
                </View>
              ))}
            </View>
          ))}
          <View style={dashboardStyles.detailsSection}>
            <Text style={dashboardStyles.formSectionTitle}>System Information</Text>
            <View style={dashboardStyles.profileRow}><Text style={dashboardStyles.profileLabel}>Status</Text><Text style={[dashboardStyles.statusBadge, record.is_active ? dashboardStyles.statusActive : dashboardStyles.statusInactive]}>{record.is_active ? 'Active' : 'Inactive'}</Text></View>
            {['created_by', 'updated_by', 'created_at', 'updated_at'].map((key) => (
              <View key={key} style={dashboardStyles.profileRow}>
                <Text style={dashboardStyles.profileLabel}>{key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}</Text>
                <Text selectable style={dashboardStyles.profileValue}>{record[key] ?? '-'}</Text>
              </View>
            ))}
          </View>
          {!isAction && (role === 'admin' || role === 'technical_manager') ? (
            <View style={dashboardStyles.formActions}>
              <Pressable accessibilityRole="button" onPress={onEdit} style={dashboardStyles.cancelButton}><Text style={dashboardStyles.cancelButtonText}>Edit</Text></Pressable>
            </View>
          ) : null}
          {role === 'admin' ? (
            <View style={dashboardStyles.formActions}>
              <Pressable accessibilityRole="button" onPress={changeStatus} disabled={isAction} style={[dashboardStyles.cancelButton, isAction && dashboardStyles.actionDisabled]}><Text style={dashboardStyles.cancelButtonText}>{record.is_active ? 'Deactivate' : 'Activate'}</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={deleteRecord} disabled={isAction} style={[dashboardStyles.deleteButton, isAction && dashboardStyles.actionDisabled]}><Text style={dashboardStyles.deleteButtonText}>Delete</Text></Pressable>
            </View>
          ) : null}
        </ScrollView>
      )}
      <ThemePopup visible={Boolean(popupMessage)} message={popupMessage} onDismiss={() => setPopupMessage('')} />
    </View>
  );
}
