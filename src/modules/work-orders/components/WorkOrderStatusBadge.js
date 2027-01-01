import React from 'react';
import { Text } from 'react-native';
import dashboardStyles from '../../../styles/dashboardStyles';
import workOrderStyles from '../workOrderStyles';

const STATUS_CONFIG = {
  draft: { label: 'Draft', style: workOrderStyles.badgeDraft },
  open: { label: 'Open', style: workOrderStyles.badgeOpen },
  completed: { label: 'Completed', style: workOrderStyles.badgeCompleted },
  cancelled: { label: 'Cancelled', style: workOrderStyles.badgeCancelled },
};

export default function WorkOrderStatusBadge({ status }) {
  const normalized = String(status || 'draft').toLowerCase();
  const config = STATUS_CONFIG[normalized] || {
    label: status || 'Unknown',
    style: workOrderStyles.badgeDraft,
  };

  return (
    <Text style={[dashboardStyles.statusBadge, config.style]}>
      {config.label}
    </Text>
  );
}
