import { withMinimumApiDuration } from '../../../services/apiTiming';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'https://api.pravrddhi.in';
const BASE_URL = API_BASE_URL.replace(/\/+$/, '');

async function readPayload(response) {
  if (response.status === 204) return null;
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function refreshAccessToken(refresh) {
  if (!refresh) return null;
  const response = await fetch(`${BASE_URL}/api/token/refresh/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ refresh }),
  });
  if (!response.ok) return null;
  const payload = await readPayload(response);
  return typeof payload?.access === 'string' ? payload.access : null;
}

function buildQuery(params) {
  const query = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) {
      query.set(key, String(value));
    }
  });
  const encoded = query.toString();
  return encoded ? `?${encoded}` : '';
}

function getDefaultErrorMessage(status, payload) {
  if (typeof payload?.detail === 'string' && payload.detail) return payload.detail;
  if (typeof payload?.message === 'string' && payload.message) return payload.message;
  if (status === 401) return 'Your session has expired. Please log in again.';
  if (status === 403) return 'Access denied. You do not have permission to perform this action.';
  if (status === 404) return 'The requested record was not found.';
  if (status >= 500) return 'A server error occurred. Please try again.';
  return `Work order request failed (${status}).`;
}

async function workOrderRequest(session, path, options = {}, onSessionUpdate) {
  return withMinimumApiDuration(() => performRequest(session, path, options, onSessionUpdate));
}

async function performRequest(session, path, options = {}, onSessionUpdate) {
  if (!session?.access) {
    const error = new Error('Your session has expired. Please log in again.');
    error.status = 401;
    throw error;
  }

  const doFetch = (access) =>
    fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${access}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(options.headers || {}),
      },
    });

  let response = await doFetch(session.access);

  if (response.status === 401 && session.refresh) {
    const access = await refreshAccessToken(session.refresh);
    if (access) {
      const updatedSession = { ...session, access };
      if (onSessionUpdate) onSessionUpdate(updatedSession);
      response = await doFetch(access);
    }
  }

  if (response.status === 204) {
    return null;
  }

  const payload = await readPayload(response);

  if (!response.ok) {
    const error = new Error(getDefaultErrorMessage(response.status, payload));
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload;
}

function stripEquipmentItems(payload) {
  if (!payload || typeof payload !== 'object') return payload;
  const { equipment_items: _ignored, ...rest } = payload;
  return rest;
}

export function listWorkOrders(session, params, onSessionUpdate) {
  return workOrderRequest(
    session,
    `/api/work-orders/${buildQuery(params)}`,
    { method: 'GET' },
    onSessionUpdate,
  );
}

export function getWorkOrder(session, id, onSessionUpdate) {
  return workOrderRequest(session, `/api/work-orders/${id}/`, { method: 'GET' }, onSessionUpdate);
}

export function createWorkOrder(session, payload, onSessionUpdate) {
  return workOrderRequest(
    session,
    '/api/work-orders/',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    onSessionUpdate,
  );
}

export function updateWorkOrder(session, id, payload, onSessionUpdate) {
  return workOrderRequest(
    session,
    `/api/work-orders/${id}/`,
    {
      method: 'PUT',
      body: JSON.stringify(stripEquipmentItems(payload)),
    },
    onSessionUpdate,
  );
}

export function patchWorkOrder(session, id, payload, onSessionUpdate) {
  return workOrderRequest(
    session,
    `/api/work-orders/${id}/`,
    {
      method: 'PATCH',
      body: JSON.stringify(stripEquipmentItems(payload)),
    },
    onSessionUpdate,
  );
}

export function deleteWorkOrder(session, id, onSessionUpdate) {
  return workOrderRequest(
    session,
    `/api/work-orders/${id}/`,
    { method: 'DELETE' },
    onSessionUpdate,
  );
}

export function listWorkOrderEquipment(session, workOrderId, params, onSessionUpdate) {
  return workOrderRequest(
    session,
    `/api/work-orders/${workOrderId}/equipment/${buildQuery(params)}`,
    { method: 'GET' },
    onSessionUpdate,
  );
}

export function getWorkOrderEquipment(session, workOrderId, equipmentId, onSessionUpdate) {
  return workOrderRequest(
    session,
    `/api/work-orders/${workOrderId}/equipment/${equipmentId}/`,
    { method: 'GET' },
    onSessionUpdate,
  );
}

export function createWorkOrderEquipment(session, workOrderId, payload, onSessionUpdate) {
  return workOrderRequest(
    session,
    `/api/work-orders/${workOrderId}/equipment/`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    onSessionUpdate,
  );
}

export function updateWorkOrderEquipment(session, workOrderId, equipmentId, payload, onSessionUpdate) {
  return workOrderRequest(
    session,
    `/api/work-orders/${workOrderId}/equipment/${equipmentId}/`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    onSessionUpdate,
  );
}

export function patchWorkOrderEquipment(session, workOrderId, equipmentId, payload, onSessionUpdate) {
  return workOrderRequest(
    session,
    `/api/work-orders/${workOrderId}/equipment/${equipmentId}/`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    onSessionUpdate,
  );
}

export function deleteWorkOrderEquipment(session, workOrderId, equipmentId, onSessionUpdate) {
  return workOrderRequest(
    session,
    `/api/work-orders/${workOrderId}/equipment/${equipmentId}/`,
    { method: 'DELETE' },
    onSessionUpdate,
  );
}
