import { withMinimumApiDuration } from './apiTiming';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'https://api.pravrddhi.in';
const BASE_URL = API_BASE_URL.replace(/\/+$/, '');

async function readPayload(response) {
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
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ refresh }),
  });
  if (!response.ok) return null;
  const payload = await readPayload(response);
  return typeof payload?.access === 'string' ? payload.access : null;
}

async function equipmentRequest(session, path, options = {}, onSessionUpdate) {
  return withMinimumApiDuration(() => performEquipmentRequest(session, path, options, onSessionUpdate));
}

async function performEquipmentRequest(session, path, options = {}, onSessionUpdate) {
  if (!session?.access) {
    const error = new Error('Your session has expired. Please log in again.');
    error.status = 401;
    throw error;
  }

  const request = (access) => fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${access}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.headers || {}),
    },
  });

  let response = await request(session.access);
  if (response.status === 401 && session.refresh) {
    const access = await refreshAccessToken(session.refresh);
    if (access) {
      const updatedSession = { ...session, access };
      if (onSessionUpdate) onSessionUpdate(updatedSession);
      response = await request(access);
    }
  }

  const payload = await readPayload(response);
  if (!response.ok) {
    const error = new Error(
      typeof payload?.detail === 'string'
        ? payload.detail
        : `Equipment request failed (${response.status}).`,
    );
    error.status = response.status;
    error.payload = payload;
    throw error;
  }
  return payload;
}

export function listEquipment(session, params, onSessionUpdate) {
  const query = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) query.set(key, String(value));
  });
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return equipmentRequest(session, `/api/equipment/${suffix}`, { method: 'GET' }, onSessionUpdate);
}

export function getEquipment(session, id, onSessionUpdate) {
  return equipmentRequest(session, `/api/equipment/${id}/`, { method: 'GET' }, onSessionUpdate);
}

export function createEquipment(session, payload, onSessionUpdate) {
  return equipmentRequest(session, '/api/equipment/', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, onSessionUpdate);
}

export function updateEquipment(session, id, payload, onSessionUpdate) {
  return equipmentRequest(session, `/api/equipment/${id}/`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }, onSessionUpdate);
}

export function patchEquipment(session, id, payload, onSessionUpdate) {
  return equipmentRequest(session, `/api/equipment/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }, onSessionUpdate);
}

export function setEquipmentStatus(session, id, isActive, onSessionUpdate) {
  return equipmentRequest(session, `/api/equipment/${id}/status/`, {
    method: 'PATCH',
    body: JSON.stringify({ is_active: isActive }),
  }, onSessionUpdate);
}

export function deleteEquipment(session, id, onSessionUpdate) {
  return equipmentRequest(session, `/api/equipment/${id}/`, { method: 'DELETE' }, onSessionUpdate);
}
