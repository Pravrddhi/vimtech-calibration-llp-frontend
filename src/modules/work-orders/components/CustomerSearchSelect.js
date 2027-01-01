import React, { useEffect, useRef, useState } from 'react';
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
import { listCustomers } from '../../../services/customer';
import workOrderStyles from '../workOrderStyles';

export default function CustomerSearchSelect({
  session,
  onSessionUpdate,
  onUnauthorized,
  selectedCustomer,
  onSelect,
  label = 'Select Customer from Customer Master',
  placeholder = 'Search customer by name, ID, city, or GST…',
  required = true,
  error,
  disabled = false,
}) {
  const [query, setQuery] = useState(selectedCustomer?.customer_name || '');
  const [results, setResults] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const requestIdRef = useRef(0);
  const skipNextSearchRef = useRef(Boolean(selectedCustomer?.customer_name));
  const debounceTimerRef = useRef(null);

  useEffect(() => {
    const nextLabel = selectedCustomer?.customer_name || '';
    if (selectedCustomer && nextLabel !== query) {
      skipNextSearchRef.current = true;
      setQuery(nextLabel);
      setIsOpen(false);
    }
    if (!selectedCustomer && skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
    }
  }, [selectedCustomer?.id, selectedCustomer?.customer_name]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  const runSearch = async (text) => {
    const currentRequest = requestIdRef.current + 1;
    requestIdRef.current = currentRequest;
    setIsLoading(true);
    setSearchError('');
    setIsOpen(true);

    try {
      const payload = await listCustomers(session, { search: text.trim() }, onSessionUpdate);
      if (requestIdRef.current !== currentRequest) return;
      setResults(Array.isArray(payload?.results) ? payload.results : []);
      setHasSearched(true);
    } catch (err) {
      if (requestIdRef.current !== currentRequest) return;
      setResults([]);
      setHasSearched(true);
      setSearchError(err?.message || 'Unable to search customers.');
      if (err?.status === 401 && onUnauthorized) onUnauthorized();
    } finally {
      if (requestIdRef.current === currentRequest) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    if (disabled) return;
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    if (!isOpen && query.trim() === '') return;

    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setHasSearched(false);
      setSearchError('');
      setIsLoading(false);
      return;
    }

    debounceTimerRef.current = setTimeout(() => {
      runSearch(trimmed);
    }, 300);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [query, disabled]);

  const handleChangeText = (value) => {
    setQuery(value);
    setSearchError('');
    setIsOpen(true);
    if (selectedCustomer) {
      onSelect(null);
    }
  };

  const handleSelectOption = (customer) => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    skipNextSearchRef.current = true;
    setQuery(customer.customer_name || '');
    setIsOpen(false);
    setSearchError('');
    onSelect(customer);
  };

  const handleClear = () => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    requestIdRef.current += 1;
    skipNextSearchRef.current = false;
    setQuery('');
    setResults([]);
    setHasSearched(false);
    setSearchError('');
    setIsOpen(false);
    onSelect(null);
  };

  return (
    <View style={workOrderStyles.searchWrap}>
      {label ? (
        <Text style={dashboardStyles.fieldLabel}>
          {label}
          {required ? <Text style={dashboardStyles.requiredMark}> *</Text> : null}
        </Text>
      ) : null}

      <View
        style={[
          workOrderStyles.searchInputRow,
          error ? workOrderStyles.searchInputError : null,
          disabled && dashboardStyles.actionDisabled,
        ]}
      >
        <Feather name="search" size={18} color={theme.colors.primaryDark} />
        <TextInput
          value={query}
          editable={!disabled}
          onChangeText={handleChangeText}
          onFocus={() => {
            if (disabled) return;
            if (!selectedCustomer && query.trim()) {
              setIsOpen(true);
              if (!hasSearched) runSearch(query);
            }
          }}
          placeholder={placeholder}
          placeholderTextColor="#94a8b5"
          style={workOrderStyles.searchInput}
          accessibilityLabel={label || 'Search customer'}
        />
        {isLoading ? (
          <ActivityIndicator size="small" color={theme.colors.primary} />
        ) : null}
        {(query || selectedCustomer) && !disabled ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear customer selection"
            onPress={handleClear}
            style={workOrderStyles.clearIconButton}
          >
            <Feather name="x" size={15} color={theme.colors.primaryDark} />
          </Pressable>
        ) : null}
      </View>

      {selectedCustomer ? (
        <View style={workOrderStyles.selectedBanner}>
          <View style={workOrderStyles.selectedBannerInfo}>
            <Text style={workOrderStyles.selectedBannerTitle}>
              Selected: {selectedCustomer.customer_name}
              {selectedCustomer.id ? ` (ID: ${selectedCustomer.id})` : ''}
            </Text>
            <Text style={workOrderStyles.selectedBannerMeta}>
              {[
                selectedCustomer.customer_identification,
                selectedCustomer.city,
                selectedCustomer.gst_number ? `GST: ${selectedCustomer.gst_number}` : '',
              ].filter(Boolean).join(' • ') || 'Customer Master linked'}
            </Text>
          </View>
          {selectedCustomer.is_active === false ? (
            <Text style={[dashboardStyles.statusBadge, dashboardStyles.statusInactive]}>Inactive</Text>
          ) : (
            <Feather name="check-circle" size={18} color="#18794e" />
          )}
        </View>
      ) : null}

      {isOpen && !disabled ? (
        <View style={workOrderStyles.dropdown}>
          {isLoading ? (
            <View style={workOrderStyles.dropdownState}>
              <ActivityIndicator size="small" color={theme.colors.primary} />
              <Text style={workOrderStyles.dropdownStateText}>Searching customers…</Text>
            </View>
          ) : searchError ? (
            <View style={workOrderStyles.dropdownState}>
              <Text style={workOrderStyles.dropdownErrorText}>{searchError}</Text>
            </View>
          ) : results.length === 0 ? (
            <View style={workOrderStyles.dropdownState}>
              <Text style={workOrderStyles.dropdownStateText}>
                {hasSearched ? 'No customers found matching your search.' : 'Type to search Customer Master.'}
              </Text>
            </View>
          ) : (
            <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: 260 }}>
              {results.map((customer, index) => (
                <Pressable
                  key={customer.id}
                  accessibilityRole="button"
                  onPress={() => handleSelectOption(customer)}
                  style={({ pressed }) => [
                    workOrderStyles.dropdownOption,
                    index === results.length - 1 && workOrderStyles.dropdownOptionLast,
                    pressed && workOrderStyles.dropdownOptionPressed,
                  ]}
                >
                  <Text style={workOrderStyles.dropdownPrimary}>
                    {customer.customer_name || '-'}
                    {customer.is_active === false ? ' (Inactive)' : ''}
                  </Text>
                  <Text style={workOrderStyles.dropdownMeta}>
                    ID: {customer.customer_identification || '-'} • City: {customer.city || '-'} • GST: {customer.gst_number || '-'}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>
      ) : null}

      {error ? <Text style={dashboardStyles.fieldError}>{error}</Text> : null}
    </View>
  );
}
