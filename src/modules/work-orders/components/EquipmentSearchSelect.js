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
import { listEquipment } from '../../../services/masterEquipment';
import workOrderStyles from '../workOrderStyles';

export default function EquipmentSearchSelect({
  session,
  onSessionUpdate,
  onUnauthorized,
  selectedEquipment,
  selectedId,
  onSelect,
  label = 'Select from Master Equipment List',
  placeholder = 'Search equipment by name, ID, model, or range…',
  error,
  disabled = false,
}) {
  const initialLabel = selectedEquipment?.equipment_name || '';
  const [query, setQuery] = useState(initialLabel);
  const [results, setResults] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const requestIdRef = useRef(0);
  const skipNextSearchRef = useRef(Boolean(initialLabel));
  const debounceTimerRef = useRef(null);

  useEffect(() => {
    const nextLabel = selectedEquipment?.equipment_name || '';
    if (selectedEquipment && nextLabel !== query) {
      skipNextSearchRef.current = true;
      setQuery(nextLabel);
      setIsOpen(false);
    }
    if (!selectedEquipment && !selectedId && skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
    }
  }, [selectedEquipment?.id, selectedEquipment?.equipment_name]);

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
      const payload = await listEquipment(session, { search: text.trim() }, onSessionUpdate);
      if (requestIdRef.current !== currentRequest) return;
      setResults(Array.isArray(payload?.results) ? payload.results : []);
      setHasSearched(true);
    } catch (err) {
      if (requestIdRef.current !== currentRequest) return;
      setResults([]);
      setHasSearched(true);
      setSearchError(err?.message || 'Unable to search master equipment.');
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
    if (selectedEquipment || selectedId) {
      onSelect(null);
    }
  };

  const handleSelectOption = (equipment) => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    skipNextSearchRef.current = true;
    setQuery(equipment.equipment_name || '');
    setIsOpen(false);
    setSearchError('');
    onSelect(equipment);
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
        <Text style={dashboardStyles.fieldLabel}>{label}</Text>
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
            if (!selectedEquipment && query.trim()) {
              setIsOpen(true);
              if (!hasSearched) runSearch(query);
            }
          }}
          placeholder={placeholder}
          placeholderTextColor="#94a8b5"
          style={workOrderStyles.searchInput}
          accessibilityLabel={label || 'Search master equipment'}
        />
        {isLoading ? (
          <ActivityIndicator size="small" color={theme.colors.primary} />
        ) : null}
        {(query || selectedEquipment || selectedId) && !disabled ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear equipment selection"
            onPress={handleClear}
            style={workOrderStyles.clearIconButton}
          >
            <Feather name="x" size={15} color={theme.colors.primaryDark} />
          </Pressable>
        ) : null}
      </View>

      {(selectedEquipment || selectedId) ? (
        <View style={workOrderStyles.selectedBanner}>
          <View style={workOrderStyles.selectedBannerInfo}>
            <Text style={workOrderStyles.selectedBannerTitle}>
              Linked Master Equipment:{' '}
              {selectedEquipment?.equipment_name || `ID #${selectedId}`}
              {selectedId ? ` (Master ID: ${selectedId})` : ''}
            </Text>
            {selectedEquipment ? (
              <Text style={workOrderStyles.selectedBannerMeta}>
                {[
                  selectedEquipment.equipment_id_number ? `Equip ID: ${selectedEquipment.equipment_id_number}` : '',
                  selectedEquipment.model_type_make_year ? `Model: ${selectedEquipment.model_type_make_year}` : '',
                  selectedEquipment.range_size ? `Range: ${selectedEquipment.range_size}` : '',
                ].filter(Boolean).join(' • ') || 'Master Equipment linked'}
              </Text>
            ) : null}
          </View>
          {selectedEquipment?.is_active === false ? (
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
              <Text style={workOrderStyles.dropdownStateText}>Searching equipment…</Text>
            </View>
          ) : searchError ? (
            <View style={workOrderStyles.dropdownState}>
              <Text style={workOrderStyles.dropdownErrorText}>{searchError}</Text>
            </View>
          ) : results.length === 0 ? (
            <View style={workOrderStyles.dropdownState}>
              <Text style={workOrderStyles.dropdownStateText}>
                {hasSearched ? 'No master equipment found matching your search.' : 'Type to search Master Equipment List.'}
              </Text>
            </View>
          ) : (
            <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: 260 }}>
              {results.map((item, index) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => handleSelectOption(item)}
                  style={({ pressed }) => [
                    workOrderStyles.dropdownOption,
                    index === results.length - 1 && workOrderStyles.dropdownOptionLast,
                    pressed && workOrderStyles.dropdownOptionPressed,
                  ]}
                >
                  <Text style={workOrderStyles.dropdownPrimary}>
                    {item.equipment_name || '-'}
                    {item.is_active === false ? ' (Inactive)' : ''}
                  </Text>
                  <Text style={workOrderStyles.dropdownMeta}>
                    ID: {item.equipment_id_number || '-'} • Model/Make: {item.model_type_make_year || '-'} • Range: {item.range_size || '-'}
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
