import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../constants/theme';
import dashboardStyles from '../styles/dashboardStyles';
import { listEquipment } from '../services/masterEquipment';
import ThemePopup from './ThemePopup';
import UniversalDateField from './UniversalDateField';
import AppButton from './AppButton';
import Can from '../permissions/Can';
import usePermissions from '../permissions/usePermissions';

const COLUMNS = [
  ['id', 'S. No.'],
  ['equipment_name', 'Equipment Name'],
  ['equipment_id_number', 'Equipment ID / Serial No.'],
  ['model_type_make_year', 'Model / Type / Make / Year'],
  ['receipt_date', 'Receipt Date'],
  ['date_placed_in_service', 'Date Placed in Service'],
  ['range_size', 'Range / Size'],
  ['least_count', 'L.C.'],
  ['last_calibration_date', 'Last Calibration Date'],
  ['calibration_due_date', 'Calibration Due Date'],
  ['calibration_from', 'Calibration From'],
  ['calibration_certificate_number', 'Certificate Number'],
  ['is_active', 'Status'],
];

export default function MasterEquipmentList({ session, onSessionUpdate, onBack, onAdd, onView, onUnauthorized }) {
  const { refreshPermissions } = usePermissions();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [equipmentName, setEquipmentName] = useState('');
  const [calibrationFrom, setCalibrationFrom] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [records, setRecords] = useState([]);
  const [count, setCount] = useState(0);
  const [next, setNext] = useState(null);
  const [previous, setPrevious] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [popupMessage, setPopupMessage] = useState('');

  const load = async (overrides = {}) => {
    setIsLoading(true);
    try {
      const payload = await listEquipment(session, {
        search: overrides.search ?? search,
        is_active: overrides.status ?? status,
        equipment_name: overrides.equipmentName ?? equipmentName,
        calibration_from: overrides.calibrationFrom ?? calibrationFrom,
        calibration_due_date: overrides.dueDate ?? dueDate,
        page: overrides.page ?? page,
        page_size: pageSize,
      }, onSessionUpdate);
      setRecords(Array.isArray(payload.results) ? payload.results : []);
      setCount(typeof payload.count === 'number' ? payload.count : 0);
      setNext(payload.next);
      setPrevious(payload.previous);
    } catch (error) {
      setPopupMessage(error.message);
      if (error.status === 401) onUnauthorized();
      if (error.status === 403) refreshPermissions();
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { load(); }, [page, status]);

  const applyFilters = () => {
    setPage(1);
    if (page === 1) load();
  };

  const clearFilters = () => {
    setSearch('');
    setStatus('all');
    setEquipmentName('');
    setCalibrationFrom('');
    setDueDate('');
    setPage(1);
    setTimeout(() => load({
      search: '',
      status: 'all',
      equipmentName: '',
      calibrationFrom: '',
      dueDate: '',
      page: 1,
    }), 0);
  };

  return (
    <View style={dashboardStyles.screen}>
      <View style={dashboardStyles.screenHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={dashboardStyles.backButton}>
          <Feather name="arrow-left" size={22} color={theme.colors.primaryDark} />
        </Pressable>
        <Text style={dashboardStyles.screenTitle}>Master Equipment List</Text>
      </View>

      <Can module="master_equipment" action="create_equipment">
        <View style={dashboardStyles.listToolbar}>
          <AppButton label="Add Equipment" icon="plus" onPress={onAdd} />
        </View>
      </Can>

      <View style={dashboardStyles.filterPanel}>
        <View style={dashboardStyles.filterGrid}>
          <TextInput value={search} onChangeText={setSearch} placeholder="General search" style={dashboardStyles.filterInput} />
          <TextInput value={equipmentName} onChangeText={setEquipmentName} placeholder="Equipment name" style={dashboardStyles.filterInput} />
          <TextInput value={calibrationFrom} onChangeText={setCalibrationFrom} placeholder="Calibration provider" style={dashboardStyles.filterInput} />
          <View style={dashboardStyles.filterDateWrap}>
            <UniversalDateField
              value={dueDate}
              onChange={setDueDate}
              label={undefined}
              required={false}
            />
          </View>
          <View style={dashboardStyles.statusFilters}>
            {[
              ['all', 'All'],
              ['true', 'Active'],
              ['false', 'Inactive'],
            ].map(([value, label]) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                onPress={() => setStatus(value)}
                style={[dashboardStyles.statusFilter, status === value && dashboardStyles.statusFilterSelected]}
              >
                <Text style={[dashboardStyles.statusFilterText, status === value && dashboardStyles.statusFilterTextSelected]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={dashboardStyles.filterActions}>
          <Pressable accessibilityRole="button" onPress={applyFilters} style={dashboardStyles.cancelButton}>
            <Text style={dashboardStyles.cancelButtonText}>Search</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={clearFilters} style={dashboardStyles.cancelButton}>
            <Text style={dashboardStyles.cancelButtonText}>Clear</Text>
          </Pressable>
        </View>
      </View>

      <View style={dashboardStyles.tableMeta}>
        <Text style={dashboardStyles.tableMetaText}>Total records: {count}</Text>
      </View>

      {isLoading ? (
        <View style={dashboardStyles.profileState}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={dashboardStyles.profileStateText}>Loading equipment…</Text>
        </View>
      ) : records.length === 0 ? (
        <View style={dashboardStyles.profileState}><Text style={dashboardStyles.profileStateText}>No equipment records found.</Text></View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={dashboardStyles.equipmentTable}>
            <View style={[dashboardStyles.tableRow, dashboardStyles.tableHeader]}>
              {COLUMNS.map(([key, label]) => (
                <Text key={key} style={[dashboardStyles.tableCell, dashboardStyles.tableHeaderCell]}>{label}</Text>
              ))}
              <Text style={[dashboardStyles.tableCell, dashboardStyles.tableHeaderCell, { width: 96 }]}>Actions</Text>
            </View>
            {records.map((record) => (
              <Pressable key={record.id} onPress={() => onView(record.id)} style={dashboardStyles.tableRow}>
                {COLUMNS.map(([key]) => (
                  <View key={key} style={[dashboardStyles.tableCell, { justifyContent: 'center' }]}>
                    {key === 'is_active' ? (
                      <Text style={[dashboardStyles.statusBadge, record.is_active ? dashboardStyles.statusActive : dashboardStyles.statusInactive]}>
                        {record.is_active ? 'Active' : 'Inactive'}
                      </Text>
                    ) : (
                      <Text numberOfLines={2} style={dashboardStyles.tableText}>{record[key] ?? '-'}</Text>
                    )}
                  </View>
                ))}
                <View style={[dashboardStyles.tableCell, { width: 96, justifyContent: 'center' }]}>
                  <Pressable accessibilityRole="button" onPress={() => onView(record.id)} style={dashboardStyles.viewButton}>
                    <Text style={dashboardStyles.viewButtonText}>View</Text>
                  </Pressable>
                </View>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}

      <View style={dashboardStyles.pagination}>
        <Pressable
          accessibilityRole="button"
          disabled={!previous || isLoading}
          onPress={() => setPage((current) => Math.max(1, current - 1))}
          style={[dashboardStyles.cancelButton, (!previous || isLoading) && dashboardStyles.actionDisabled]}
        >
          <Text style={dashboardStyles.cancelButtonText}>Previous</Text>
        </Pressable>
        <Text style={dashboardStyles.pageText}>Page {page}</Text>
        <Pressable
          accessibilityRole="button"
          disabled={!next || isLoading}
          onPress={() => setPage((current) => current + 1)}
          style={[dashboardStyles.cancelButton, (!next || isLoading) && dashboardStyles.actionDisabled]}
        >
          <Text style={dashboardStyles.cancelButtonText}>Next</Text>
        </Pressable>
      </View>
      <ThemePopup visible={Boolean(popupMessage)} message={popupMessage} onDismiss={() => setPopupMessage('')} />
    </View>
  );
}
