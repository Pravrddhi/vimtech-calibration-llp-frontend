export const EMPTY_EQUIPMENT_ITEM = {
  master_equipment: null,
  equipment_certificate_name: '',
  equipment_reference_code: '',
  equipment_name: '',
  range_size_capacity: '',
  least_count_step: '',
  range_tolerance_details: '',
  least_count_step_details: '',
  grade_accuracy: '',
  measurement_uncertainty: '',
  quantity: '1',
  id_number: '',
  serial_number: '',
  make_model: '',
  work_order_number: '',
  calibration_requirement: '',
  frequency_months: '',
  delivery_commitment_date: '',
  part_number: '',
  part_name: '',
  drawing_number: '',
  department: '',
  condition_at_receipt: '',
  additional_information: '',
  source_customer: '',
};

export function createEmptyEquipmentItem() {
  return { ...EMPTY_EQUIPMENT_ITEM };
}

export function isValidIsoDate(value) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isEquipmentItemDirty(item) {
  if (!item) return false;
  if (item.master_equipment) return true;
  return Object.entries(item).some(([key, value]) => {
    if (key === 'master_equipment' || key === '_selectedEquipment') return false;
    if (key === 'quantity') {
      const text = String(value ?? '').trim();
      return text !== '' && text !== '1';
    }
    return String(value ?? '').trim() !== '';
  });
}

export function mapMasterEquipmentToForm(equipment) {
  if (!equipment) return {};
  return {
    master_equipment: equipment.id,
    equipment_name: equipment.equipment_name ?? '',
    id_number: equipment.equipment_id_number ?? '',
    make_model: equipment.model_type_make_year ?? '',
    range_size_capacity: equipment.range_size ?? '',
    least_count_step: equipment.least_count ?? '',
    grade_accuracy: equipment.declared_accuracy ?? '',
    measurement_uncertainty: equipment.measurement_uncertainty ?? '',
  };
}

export function validateEquipmentItem(item) {
  const errors = {};

  if (item.quantity !== '' && item.quantity !== null && item.quantity !== undefined) {
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      errors.quantity = 'Quantity must be a positive whole number.';
    }
  }

  if (item.frequency_months !== '' && item.frequency_months !== null && item.frequency_months !== undefined) {
    const freq = Number(item.frequency_months);
    if (!Number.isInteger(freq) || freq < 1) {
      errors.frequency_months = 'Frequency (Months) must be a positive whole number.';
    }
  }

  if (item.delivery_commitment_date && !isValidIsoDate(item.delivery_commitment_date)) {
    errors.delivery_commitment_date = 'Enter a valid date (YYYY-MM-DD).';
  }

  return errors;
}

export function serializeEquipmentItem(item) {
  const payload = {};

  if (item.master_equipment !== null && item.master_equipment !== undefined && item.master_equipment !== '') {
    payload.master_equipment = Number(item.master_equipment);
  }

  const textFields = [
    'equipment_certificate_name',
    'equipment_reference_code',
    'equipment_name',
    'range_size_capacity',
    'least_count_step',
    'range_tolerance_details',
    'least_count_step_details',
    'grade_accuracy',
    'measurement_uncertainty',
    'id_number',
    'serial_number',
    'make_model',
    'work_order_number',
    'calibration_requirement',
    'part_number',
    'part_name',
    'drawing_number',
    'department',
    'condition_at_receipt',
    'additional_information',
    'source_customer',
  ];

  textFields.forEach((field) => {
    const raw = item[field];
    if (raw !== undefined && raw !== null) {
      const trimmed = String(raw).trim();
      if (trimmed !== '') {
        payload[field] = trimmed;
      }
    }
  });

  if (item.quantity !== '' && item.quantity !== null && item.quantity !== undefined) {
    payload.quantity = Number(item.quantity);
  }

  if (item.frequency_months !== '' && item.frequency_months !== null && item.frequency_months !== undefined) {
    payload.frequency_months = Number(item.frequency_months);
  }

  if (item.delivery_commitment_date && String(item.delivery_commitment_date).trim() !== '') {
    payload.delivery_commitment_date = String(item.delivery_commitment_date).trim();
  }

  return payload;
}

export function equipmentRecordToForm(record) {
  if (!record) return createEmptyEquipmentItem();
  const next = createEmptyEquipmentItem();
  Object.keys(EMPTY_EQUIPMENT_ITEM).forEach((key) => {
    if (key === 'master_equipment') {
      next.master_equipment = record.master_equipment ?? null;
    } else if (key === 'quantity' || key === 'frequency_months') {
      next[key] = record[key] !== null && record[key] !== undefined ? String(record[key]) : '';
    } else {
      next[key] = record[key] ?? '';
    }
  });
  return next;
}

export function parseEquipmentApiErrors(payload) {
  const fieldErrors = {};
  const generalErrors = [];

  if (!payload || typeof payload !== 'object') {
    return { fieldErrors, generalErrors };
  }

  Object.entries(payload).forEach(([key, value]) => {
    const message = Array.isArray(value)
      ? value.map((item) => (typeof item === 'string' ? item : JSON.stringify(item))).join(' ')
      : typeof value === 'string'
        ? value
        : JSON.stringify(value);

    if (key in EMPTY_EQUIPMENT_ITEM) {
      fieldErrors[key] = message;
    } else {
      generalErrors.push(message);
    }
  });

  return { fieldErrors, generalErrors };
}
