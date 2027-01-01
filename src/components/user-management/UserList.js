import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import theme from '../../constants/theme';
import dashboardStyles from '../../styles/dashboardStyles';
import usePermissions from '../../permissions/usePermissions';
import { getUsers } from '../../services/userService';
import AppButton from '../AppButton';
import UserTypeDropdown from './UserTypeDropdown';
import {
  PasswordSetupStatusBadge,
  UserAccountStatusBadge,
  formatUserTypeName,
} from './UserStatus';

const PAGE_SIZE_OPTIONS = [20, 50, 100];

function formatDateJoined(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getFullYear()}`;
}

export default function UserList({
  session,
  onSessionUpdate,
  onUnauthorized,
  onPasswordChangeRequired,
  userTypeOptions = [],
  isLoadingUserTypes = false,
  userTypesError = '',
  onRetryUserTypes,
  refreshToken = 0,
  onView,
  onEdit,
  onActivate,
  onDeactivate,
  onResetPassword,
  onDelete,
}) {
  const { can, refreshPermissions } = usePermissions();
  const canView = can('user_management', 'view_users');
  const canEdit = can('user_management', 'update_user');
  const canActivate = can('user_management', 'activate_user');
  const canDeactivate = can('user_management', 'deactivate_user');
  const canResetPassword = can('user_management', 'reset_user_password');
  const canDelete = can('user_management', 'delete_user');

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [userTypeFilter, setUserTypeFilter] = useState('');
  const [isActiveFilter, setIsActiveFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [records, setRecords] = useState([]);
  const [count, setCount] = useState(0);
  const [next, setNext] = useState(null);
  const [previous, setPrevious] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [listError, setListError] = useState('');
  const debounceTimerRef = useRef(null);
  const reqIdRef = useRef(0);

  // Debounce search input (350ms) and reset pagination
  useEffect(() => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      const trimmed = searchInput.trim();
      setSearchQuery((prev) => {
        if (prev !== trimmed) setPage(1);
        return trimmed;
      });
    }, 350);
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [searchInput]);

  const load = async () => {
    if (!canView) {
      setIsLoading(false);
      return;
    }

    const reqId = reqIdRef.current + 1;
    reqIdRef.current = reqId;
    setIsLoading(true);
    setListError('');

    try {
      const payload = await getUsers(
        session,
        {
          search: searchQuery,
          user_type: userTypeFilter,
          is_active: isActiveFilter,
          page,
          page_size: pageSize,
        },
        onSessionUpdate,
      );
      if (reqIdRef.current !== reqId) return;
      setRecords(Array.isArray(payload?.results) ? payload.results : []);
      setCount(typeof payload?.count === 'number' ? payload.count : 0);
      setNext(payload?.next ?? null);
      setPrevious(payload?.previous ?? null);
    } catch (error) {
      if (reqIdRef.current !== reqId) return;
      if (error?.status === 401 && onUnauthorized) {
        onUnauthorized();
        return;
      }
      if (error?.status === 403) {
        const msg = String(error?.message || '').toLowerCase();
        if (msg.includes('password change is required') && onPasswordChangeRequired) {
          onPasswordChangeRequired(error);
          return;
        }
        refreshPermissions();
      }
      setListError(error?.message || 'Unable to load users.');
    } finally {
      if (reqIdRef.current === reqId) setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [searchQuery, userTypeFilter, isActiveFilter, page, pageSize, refreshToken]);

  const clearFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setUserTypeFilter('');
    setIsActiveFilter('all');
    setPage(1);
    setPageSize(20);
  };

  const hasAnyExtraAction = canEdit || canActivate || canDeactivate || canResetPassword || canDelete;
  const actionsWidth = hasAnyExtraAction ? 390 : 100;
  const tableMinWidth = 1040 + actionsWidth;

  return (
    <View style={styles.wrap}>
      <View style={[styles.filterCard, { zIndex: 25 }]}>
        <View style={styles.filterTopRow}>
          <View style={styles.searchCol}>
            <Text style={styles.filterLabel}>Search Users</Text>
            <TextInput
              value={searchInput}
              onChangeText={setSearchInput}
              placeholder="Search by username, email, or phone…"
              placeholderTextColor="#94a8b5"
              accessibilityLabel="Search Users"
              style={styles.searchInput}
            />
          </View>

          <View style={[styles.typeCol, { zIndex: 35 }]}>
            <UserTypeDropdown
              label="User Type"
              options={userTypeOptions}
              value={userTypeFilter}
              onChange={(val) => {
                setUserTypeFilter(val);
                setPage(1);
              }}
              loading={isLoadingUserTypes}
              loadError={userTypesError}
              onRetry={onRetryUserTypes}
              required={false}
              includeAllOption
              allOptionLabel="All User Types"
            />
          </View>
        </View>

        <View style={styles.filterBottomRow}>
          <View style={styles.filterGroup}>
            <Text style={styles.filterLabel}>Status</Text>
            <View style={styles.pillGroup}>
              {[
                ['all', 'All'],
                ['true', 'Active'],
                ['false', 'Inactive'],
              ].map(([value, label]) => {
                const selected = isActiveFilter === value;
                return (
                  <Pressable
                    key={value}
                    accessibilityRole="button"
                    onPress={() => {
                      setIsActiveFilter(value);
                      setPage(1);
                    }}
                    style={[styles.pill, selected && styles.pillSelected]}
                  >
                    <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.filterGroup}>
            <Text style={styles.filterLabel}>Page Size</Text>
            <View style={styles.pillGroup}>
              {PAGE_SIZE_OPTIONS.map((size) => {
                const selected = pageSize === size;
                return (
                  <Pressable
                    key={size}
                    accessibilityRole="button"
                    onPress={() => {
                      setPageSize(size);
                      setPage(1);
                    }}
                    style={[styles.pill, styles.pillCompact, selected && styles.pillSelected]}
                  >
                    <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                      {size}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <AppButton
            label="Clear Filters"
            icon="x"
            variant="outline"
            onPress={clearFilters}
            style={styles.clearBtn}
          />
        </View>
      </View>

      {listError ? (
        <View style={styles.errorWrap}>
          <Text accessibilityRole="alert" style={dashboardStyles.formError}>
            {listError}
          </Text>
          <AppButton
            label="Retry"
            icon="refresh-cw"
            variant="outline"
            onPress={load}
            style={styles.clearBtn}
          />
        </View>
      ) : null}

      <View style={dashboardStyles.tableMeta}>
        <Text style={dashboardStyles.tableMetaText}>
          Total users: {count} (Showing {records.length} on page {page})
        </Text>
      </View>

      {isLoading ? (
        <View style={dashboardStyles.profileState}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={dashboardStyles.profileStateText}>Loading users…</Text>
        </View>
      ) : records.length === 0 ? (
        <View style={dashboardStyles.profileState}>
          <Text style={dashboardStyles.profileStateText}>
            No users found matching your filters.
          </Text>
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ flexGrow: 1 }}>
          <View style={[styles.table, { minWidth: tableMinWidth }]}>
            <View style={[dashboardStyles.tableRow, dashboardStyles.tableHeader]}>
              <Text style={[dashboardStyles.tableCell, dashboardStyles.tableHeaderCell, { width: 140 }]}>Username</Text>
              <Text style={[dashboardStyles.tableCell, dashboardStyles.tableHeaderCell, { width: 210 }]}>Email</Text>
              <Text style={[dashboardStyles.tableCell, dashboardStyles.tableHeaderCell, { width: 130 }]}>Phone Number</Text>
              <Text style={[dashboardStyles.tableCell, dashboardStyles.tableHeaderCell, { width: 160 }]}>User Type</Text>
              <Text style={[dashboardStyles.tableCell, dashboardStyles.tableHeaderCell, { width: 95 }]}>Status</Text>
              <Text style={[dashboardStyles.tableCell, dashboardStyles.tableHeaderCell, { width: 195 }]}>Password Status</Text>
              <Text style={[dashboardStyles.tableCell, dashboardStyles.tableHeaderCell, { width: 110 }]}>Date Joined</Text>
              <Text style={[dashboardStyles.tableCell, dashboardStyles.tableHeaderCell, { width: actionsWidth }]}>Actions</Text>
            </View>

            {records.map((user) => (
              <View key={user.id} style={dashboardStyles.tableRow}>
                <View style={[dashboardStyles.tableCell, { width: 140, justifyContent: 'center' }]}>
                  <Text numberOfLines={1} style={[dashboardStyles.tableText, { fontWeight: '700' }]}>
                    {user.username || '-'}
                  </Text>
                </View>
                <View style={[dashboardStyles.tableCell, { width: 210, justifyContent: 'center' }]}>
                  <Text numberOfLines={1} style={dashboardStyles.tableText}>
                    {user.email || '-'}
                  </Text>
                </View>
                <View style={[dashboardStyles.tableCell, { width: 130, justifyContent: 'center' }]}>
                  <Text style={dashboardStyles.tableText}>{user.phone_number || '-'}</Text>
                </View>
                <View style={[dashboardStyles.tableCell, { width: 160, justifyContent: 'center' }]}>
                  <Text numberOfLines={2} style={dashboardStyles.tableText}>
                    {formatUserTypeName(user.user_type, userTypeOptions)}
                  </Text>
                </View>
                <View style={[dashboardStyles.tableCell, { width: 95, justifyContent: 'center' }]}>
                  <UserAccountStatusBadge isActive={Boolean(user.is_active)} />
                </View>
                <View style={[dashboardStyles.tableCell, { width: 195, justifyContent: 'center' }]}>
                  <PasswordSetupStatusBadge mustChangePassword={user.must_change_password} />
                </View>
                <View style={[dashboardStyles.tableCell, { width: 110, justifyContent: 'center' }]}>
                  <Text style={dashboardStyles.tableText}>{formatDateJoined(user.date_joined)}</Text>
                </View>
                <View style={[dashboardStyles.tableCell, { width: actionsWidth, justifyContent: 'center' }]}>
                  <View style={styles.actionsRow}>
                    <AppButton
                      label="View"
                      variant="outline"
                      style={styles.rowBtn}
                      onPress={() => onView(user.id)}
                    />
                    {canEdit ? (
                      <AppButton
                        label="Edit"
                        variant="outline"
                        style={styles.rowBtn}
                        onPress={() => onEdit(user.id)}
                      />
                    ) : null}
                    {user.is_active && canDeactivate ? (
                      <AppButton
                        label="Deactivate"
                        variant="outline"
                        style={styles.rowBtn}
                        onPress={() => onDeactivate(user)}
                      />
                    ) : null}
                    {!user.is_active && canActivate ? (
                      <AppButton
                        label="Activate"
                        variant="outline"
                        style={styles.rowBtn}
                        onPress={() => onActivate(user)}
                      />
                    ) : null}
                    {canResetPassword ? (
                      <AppButton
                        label="Reset"
                        variant="outline"
                        style={styles.rowBtn}
                        onPress={() => onResetPassword(user)}
                      />
                    ) : null}
                    {canDelete ? (
                      <AppButton
                        label="Delete"
                        variant="danger"
                        style={styles.rowBtn}
                        onPress={() => onDelete(user)}
                      />
                    ) : null}
                  </View>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      )}

      <View style={dashboardStyles.pagination}>
        <AppButton
          label="Previous"
          variant="outline"
          disabled={!previous || isLoading}
          onPress={() => setPage((curr) => Math.max(1, curr - 1))}
        />
        <Text style={dashboardStyles.pageText}>Page {page}</Text>
        <AppButton
          label="Next"
          variant="outline"
          disabled={!next || isLoading}
          onPress={() => setPage((curr) => curr + 1)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    maxWidth: 1280,
    alignSelf: 'center',
  },
  filterCard: {
    marginBottom: 16,
    padding: 18,
    borderRadius: 16,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 14,
  },
  filterTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: 14,
  },
  searchCol: {
    flex: 1.5,
    minWidth: 240,
  },
  typeCol: {
    flex: 1,
    minWidth: 220,
  },
  filterLabel: {
    color: theme.colors.primaryDark,
    fontFamily: 'Montserrat',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  searchInput: {
    height: 46,
    borderWidth: 1,
    borderColor: '#d7e0e6',
    borderRadius: 9,
    paddingHorizontal: 12,
    fontFamily: 'Montserrat',
    fontSize: 13,
    color: theme.colors.text,
    backgroundColor: '#fff',
    outlineStyle: 'none',
  },
  filterBottomRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#e6f2f6',
  },
  filterGroup: {
    gap: 2,
  },
  pillGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    height: 40,
    minWidth: 64,
    paddingHorizontal: 14,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillCompact: {
    minWidth: 50,
    paddingHorizontal: 12,
  },
  pillSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  pillText: {
    color: theme.colors.primaryDark,
    fontFamily: 'Montserrat',
    fontSize: 13,
    fontWeight: '600',
  },
  pillTextSelected: {
    color: '#fff',
  },
  clearBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignSelf: 'auto',
  },
  errorWrap: {
    marginBottom: 12,
    gap: 8,
    alignItems: 'flex-start',
  },
  table: {
    width: '100%',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: theme.colors.surface,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  rowBtn: {
    minHeight: 34,
    minWidth: 58,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignSelf: 'auto',
  },
});
