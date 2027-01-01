import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import theme from '../../constants/theme';
import dashboardStyles from '../../styles/dashboardStyles';
import AppButton from '../AppButton';

export default function UserTypeDropdown({
  label = 'User Type',
  options = [],
  value,
  onChange,
  loading = false,
  loadError = '',
  onRetry,
  error = '',
  required = true,
  placeholder = 'Select user type',
  includeAllOption = false,
  allOptionLabel = 'All User Types',
  disabled = false,
}) {
  const [open, setOpen] = useState(false);

  const selectedOption = options.find((opt) => opt.value === value);
  const displayLabel = selectedOption
    ? selectedOption.label
    : includeAllOption && !value
      ? allOptionLabel
      : placeholder;

  const isDisabled = disabled || loading || Boolean(loadError);

  return (
    <View style={styles.wrap}>
      {label ? (
        <Text style={dashboardStyles.fieldLabel}>
          {label}
          {required ? <Text style={dashboardStyles.requiredMark}> *</Text> : null}
        </Text>
      ) : null}

      {loading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <Text style={styles.stateText}>Loading user types…</Text>
        </View>
      ) : loadError ? (
        <View style={styles.errorBox}>
          <Text accessibilityRole="alert" style={styles.errorBoxText}>
            {loadError}
          </Text>
          {onRetry ? (
            <AppButton
              label="Retry"
              icon="refresh-cw"
              variant="outline"
              onPress={onRetry}
              style={styles.retryBtn}
            />
          ) : null}
        </View>
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label || 'User Type'}
            disabled={isDisabled}
            onPress={() => setOpen((prev) => !prev)}
            style={[
              styles.trigger,
              error ? dashboardStyles.customerInputError : null,
              isDisabled && dashboardStyles.actionDisabled,
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.triggerText,
                !selectedOption && !(includeAllOption && !value) && styles.placeholderText,
              ]}
            >
              {displayLabel}
            </Text>
            <Feather
              name={open ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={theme.colors.primaryDark}
            />
          </Pressable>

          {open && !isDisabled ? (
            <View style={styles.dropdown}>
              <ScrollView nestedScrollEnabled style={{ maxHeight: 220 }}>
                {includeAllOption ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      onChange('');
                      setOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.option,
                      !value && styles.optionSelected,
                      pressed && styles.optionPressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        !value && styles.optionTextSelected,
                      ]}
                    >
                      {allOptionLabel}
                    </Text>
                    {!value ? (
                      <Feather name="check" size={16} color={theme.colors.primary} />
                    ) : null}
                  </Pressable>
                ) : null}

                {options.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.stateText}>No user types available.</Text>
                  </View>
                ) : (
                  options.map((opt, idx) => {
                    const isSelected = value === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        accessibilityRole="button"
                        onPress={() => {
                          onChange(opt.value);
                          setOpen(false);
                        }}
                        style={({ pressed }) => [
                          styles.option,
                          idx === options.length - 1 && styles.optionLast,
                          isSelected && styles.optionSelected,
                          pressed && styles.optionPressed,
                        ]}
                      >
                        <Text
                          style={[
                            styles.optionText,
                            isSelected && styles.optionTextSelected,
                          ]}
                        >
                          {opt.label}
                        </Text>
                        {isSelected ? (
                          <Feather name="check" size={16} color={theme.colors.primary} />
                        ) : null}
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            </View>
          ) : null}
        </>
      )}

      {error ? <Text style={dashboardStyles.fieldError}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    zIndex: 25,
  },
  trigger: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderWidth: 1,
    borderColor: '#d7e0e6',
    borderRadius: 9,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
  },
  triggerText: {
    flex: 1,
    color: theme.colors.text,
    fontFamily: 'Montserrat',
    fontSize: 14,
  },
  placeholderText: {
    color: '#94a8b5',
  },
  dropdown: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
    overflow: 'hidden',
    shadowColor: theme.colors.primaryDark,
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  option: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e9f4f7',
  },
  optionLast: {
    borderBottomWidth: 0,
  },
  optionSelected: {
    backgroundColor: '#eefaff',
  },
  optionPressed: {
    backgroundColor: theme.colors.surfaceTint,
  },
  optionText: {
    color: theme.colors.text,
    fontFamily: 'Montserrat',
    fontSize: 14,
  },
  optionTextSelected: {
    color: theme.colors.primaryDark,
    fontWeight: '700',
  },
  stateBox: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 9,
    paddingHorizontal: 12,
    backgroundColor: '#f6fbfd',
  },
  stateText: {
    color: theme.colors.textMuted,
    fontFamily: 'Montserrat',
    fontSize: 13,
  },
  errorBox: {
    borderWidth: 1,
    borderColor: '#f0b8bd',
    borderRadius: 9,
    padding: 10,
    backgroundColor: '#fff4f5',
    gap: 8,
  },
  errorBoxText: {
    color: '#b52e3b',
    fontFamily: 'Montserrat',
    fontSize: 12,
    lineHeight: 18,
  },
  retryBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  emptyBox: {
    padding: 12,
    alignItems: 'center',
  },
});
