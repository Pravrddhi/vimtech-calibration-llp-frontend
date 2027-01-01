import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../constants/theme';
import dashboardStyles from '../styles/dashboardStyles';
import { listCustomers } from '../services/customer';
import AppButton from './AppButton';
import ThemePopup from './ThemePopup';
import Can from '../permissions/Can';
import usePermissions from '../permissions/usePermissions';

const COLUMNS = [
  ['id', 'Customer ID'],
  ['customer_identification', 'Customer Identification'],
  ['customer_name', 'Customer Name'],
  ['city', 'City'],
  ['state', 'State'],
  ['country', 'Country'],
  ['gst_number', 'GST Number'],
  ['contact_person_name', 'Contact Person'],
  ['contact_number', 'Contact Number'],
  ['email', 'Email'],
  ['po_number', 'PO Number'],
  ['is_active', 'Status'],
];

export default function CustomerMasterList({ session, onSessionUpdate, onBack, onAdd, onView, onUnauthorized }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [records, setRecords] = useState([]);
  const [count, setCount] = useState(0);
  const [next, setNext] = useState(null);
  const [previous, setPrevious] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [popupMessage, setPopupMessage] = useState('');
  const { refreshPermissions } = usePermissions();

  const load = async (overrides = {}) => {
    setIsLoading(true);
    try {
      const payload = await listCustomers(session, {
        search: overrides.search ?? search,
        is_active: overrides.status ?? status,
        page: overrides.page ?? page,
        page_size: 20,
      }, onSessionUpdate);
      setRecords(Array.isArray(payload.results) ? payload.results : []);
      setCount(typeof payload.count === 'number' ? payload.count : 0);
      setNext(payload.next);
      setPrevious(payload.previous);
    } catch (error) {
      console.error('Customer Master API Error', {
        message: error?.message,
        status: error?.status,
        method: error?.method || 'GET',
        url: error?.url || '/api/customers/',
      });
      setPopupMessage(error?.message || 'Unable to load customers.');
      if (error.status === 401) onUnauthorized();
      if (error.status === 403) refreshPermissions();
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { load(); }, [page, status]);

  const clearFilters = () => {
    setSearch('');
    setStatus('all');
    setPage(1);
    setTimeout(() => load({ search: '', status: 'all', page: 1 }), 0);
  };

  return (
    <View style={dashboardStyles.screen}>
      <View style={dashboardStyles.screenHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={dashboardStyles.backButton}>
          <Feather name="arrow-left" size={22} color={theme.colors.primaryDark} />
        </Pressable>
        <Text style={dashboardStyles.screenTitle}>Customer Master</Text>
      </View>

      <Can module="customer_master" action="create_customer">
        <View style={dashboardStyles.listToolbar}>
          <AppButton label="Add New Customer" icon="plus" onPress={onAdd} />
        </View>
      </Can>

      <View style={dashboardStyles.filterPanel}>
        <View style={dashboardStyles.filterGrid}>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search by Customer Name"
            style={dashboardStyles.filterInput}
          />
          <View style={dashboardStyles.statusFilters}>
            {[['all', 'All'], ['true', 'Active'], ['false', 'Inactive']].map(([value, label]) => (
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
          <AppButton label="Search" icon="search" variant="outline" onPress={() => { setPage(1); if (page === 1) load({ page: 1 }); }} />
          <AppButton label="Clear" variant="outline" onPress={clearFilters} />
        </View>
      </View>

      <View style={dashboardStyles.tableMeta}>
        <Text style={dashboardStyles.tableMetaText}>Total records: {count}</Text>
      </View>

      {isLoading ? (
        <View style={dashboardStyles.profileState}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={dashboardStyles.profileStateText}>Loading customers…</Text>
        </View>
      ) : records.length === 0 ? (
        <View style={dashboardStyles.profileState}>
          <Text style={dashboardStyles.profileStateText}>No customer records found.</Text>
        </View>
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
                  <AppButton label="View" variant="outline" onPress={() => onView(record.id)} style={{ minHeight: 34 }} />
                </View>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}

      <View style={dashboardStyles.pagination}>
        <AppButton label="Previous" variant="outline" disabled={!previous || isLoading} onPress={() => setPage((current) => Math.max(1, current - 1))} />
        <Text style={dashboardStyles.pageText}>Page {page}</Text>
        <AppButton label="Next" variant="outline" disabled={!next || isLoading} onPress={() => setPage((current) => current + 1)} />
      </View>
      <ThemePopup visible={Boolean(popupMessage)} message={popupMessage} onDismiss={() => setPopupMessage('')} />
    </View>
  );
}
