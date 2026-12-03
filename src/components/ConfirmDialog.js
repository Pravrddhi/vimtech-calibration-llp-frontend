import React from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import AppButton from './AppButton';
import dashboardStyles from '../styles/dashboardStyles';

export default function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = false,
  isLoading = false,
  onCancel,
  onConfirm,
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={dashboardStyles.confirmBackdrop}>
        <View
          accessibilityViewIsModal
          accessibilityRole="alert"
          style={dashboardStyles.confirmCard}
        >
          <Text style={dashboardStyles.confirmTitle}>{title}</Text>
          <Text style={dashboardStyles.confirmMessage}>{message}</Text>
          <View style={dashboardStyles.formActions}>
            <AppButton label="Cancel" variant="outline" onPress={onCancel} disabled={isLoading} />
            <AppButton
              label={confirmLabel}
              variant={destructive ? 'danger' : 'primary'}
              onPress={onConfirm}
              loading={isLoading}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
