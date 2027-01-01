import {
  isValidIsoDate,
  validateEquipmentItem,
} from './workOrderEquipmentValidation';

export const WORK_ORDER_STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'open', label: 'Open' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

export const EMPTY_WORK_ORDER_FORM = {
  customer: null,
  certificate_customer_name: '',
  billing_customer_name: '',
  customer_address_line_1: '',
  customer_address_line_2: '',
  work_order_customer_name: '',
  work_order_address_line_1: '',
  work_order_address_line_2: '',
  vo_number: '',
  challan_number: '',
  challan_date: '',
  receipt_date: '',
  quantity: '1',
  received_by: '',
  through_required_in_certificate: false,
  remarks: '',
  status: 'open',
};

export function mapCustomerToWorkOrderFields(customer) {
  if (!customer) return {};
  return {
    customer: customer.id,
    certificate_customer_name: customer.customer_name ?? '',
    billing_customer_name: customer.customer_name ?? '',
    work_order_customer_name: customer.customer_name ?? '',
    customer_address_line_1: customer.address_line_1 ?? '',
    customer_address_line_2: customer.address_line_2 ?? '',
    work_order_address_line_1: customer.address_line_1 ?? '',
    work_order_address_line_2: customer.address_line_2 ?? '',
  };
}

export function validateStatusEquipmentCount(status, declaredQuantity, equipmentCount) {
  if (!Number.isInteger(declaredQuantity) || declaredQuantity < 1) {
    return null;
  }

  if (equipmentCount > declaredQuantity) {
    return `Cannot have more than ${declaredQuantity} equipment entries (currently ${equipmentCount}).`;
  }

  if ((status === 'open' || status === 'completed') && equipmentCount !== declaredQuantity) {
    return `Expected ${declaredQuantity} equipment entries for status '${status}', got ${equipmentCount}.`;
  }

  return null;
}

export function validateWorkOrderForm(form, equipmentItems, { isEdit = false, existingEquipmentCount = 0 } = {}) {
  const fieldErrors = {};
  const equipmentErrors = {};
  let generalError = '';

  if (!form.customer) {
    fieldErrors.customer = 'Select a customer from Customer Master.';
  }

  if (form.challan_date && !isValidIsoDate(form.challan_date)) {
    fieldErrors.challan_date = 'Enter a valid date (YYYY-MM-DD).';
  }

  if (form.receipt_date && !isValidIsoDate(form.receipt_date)) {
    fieldErrors.receipt_date = 'Enter a valid date (YYYY-MM-DD).';
  }

  const parsedQuantity = Number(form.quantity);
  if (form.quantity === '' || form.quantity === null || form.quantity === undefined) {
    fieldErrors.quantity = 'Enter the quantity of IUC / UUC / DUC.';
  } else if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
    fieldErrors.quantity = 'Quantity must be a positive whole number.';
  }

  if (!WORK_ORDER_STATUS_OPTIONS.some((opt) => opt.value === form.status)) {
    fieldErrors.status = 'Select a valid Work Order status.';
  }

  if (isEdit) {
    if (!fieldErrors.quantity && !fieldErrors.status) {
      const countError = validateStatusEquipmentCount(form.status, parsedQuantity, existingEquipmentCount);
      if (countError) {
        fieldErrors.status = countError;
      }
    }
  } else {
    const items = Array.isArray(equipmentItems) ? equipmentItems : [];
    if (!fieldErrors.quantity && !fieldErrors.status) {
      const countError = validateStatusEquipmentCount(form.status, parsedQuantity, items.length);
      if (countError) {
        fieldErrors.equipment_count = countError;
        generalError = countError;
      }
    }

    items.forEach((item, index) => {
      const itemErrors = validateEquipmentItem(item);
      if (Object.keys(itemErrors).length > 0) {
        equipmentErrors[index] = itemErrors;
      }
    });
  }

  const isValid =
    Object.keys(fieldErrors).length === 0 &&
    Object.keys(equipmentErrors).length === 0 &&
    !generalError;

  return {
    isValid,
    fieldErrors,
    equipmentErrors,
    generalError,
  };
}

export function formatErrorValue(value) {
  if (Array.isArray(value)) {
    return value
      .map((entry) => (typeof entry === 'string' ? entry : formatErrorValue(entry)))
      .filter(Boolean)
      .join(' ');
  }
  if (value && typeof value === 'object') {
    return Object.entries(value)
      .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${formatErrorValue(v)}`)
      .join(' ');
  }
  return String(value ?? '');
}

export function parseWorkOrderApiErrors(payload) {
  const fieldErrors = {};
  const equipmentErrors = {};
  const equipmentGeneralErrors = {};
  const generalErrors = [];

  if (!payload || typeof payload !== 'object') {
    return { fieldErrors, equipmentErrors, equipmentGeneralErrors, generalError: '' };
  }

  Object.entries(payload).forEach(([key, value]) => {
    if (key === 'equipment_items') {
      if (Array.isArray(value)) {
        value.forEach((itemError, index) => {
          if (!itemError) return;
          if (typeof itemError === 'string') {
            equipmentGeneralErrors[index] = itemError;
          } else if (typeof itemError === 'object' && Object.keys(itemError).length > 0) {
            const perField = {};
            const perItemGeneral = [];
            Object.entries(itemError).forEach(([eKey, eVal]) => {
              const msg = formatErrorValue(eVal);
              if (eKey === 'non_field_errors' || eKey === 'detail') {
                perItemGeneral.push(msg);
              } else {
                perField[eKey] = msg;
              }
            });
            if (Object.keys(perField).length > 0) {
              equipmentErrors[index] = perField;
            }
            if (perItemGeneral.length > 0) {
              equipmentGeneralErrors[index] = perItemGeneral.join(' ');
            }
          }
        });
      } else {
        const msg = formatErrorValue(value);
        if (msg) generalErrors.push(msg);
      }
      return;
    }

    if (key in EMPTY_WORK_ORDER_FORM) {
      fieldErrors[key] = formatErrorValue(value);
    } else {
      const msg = formatErrorValue(value);
      if (msg) generalErrors.push(msg);
    }
  });

  return {
    fieldErrors,
    equipmentErrors,
    equipmentGeneralErrors,
    generalError: generalErrors.join(' '),
  };
}
