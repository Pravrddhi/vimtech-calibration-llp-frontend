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

export async function createCustomer(session, payload, onSessionUpdate) {
  return withMinimumApiDuration(() => performCreateCustomer(session, payload, onSessionUpdate));
}

async function performCreateCustomer(session, payload, onSessionUpdate) {
  if (!session?.access) {
    const error = new Error('Your session has expired. Please log in again.');
    error.status = 401;
    throw error;
  }

  const request = async (access) => fetch(`${BASE_URL}/api/customers/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${access}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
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

  const responsePayload = await readPayload(response);

  if (!response.ok) {
    const error = new Error(
      typeof responsePayload?.detail === 'string'
        ? responsePayload.detail
        : `Customer registration failed (${response.status}).`,
    );
    error.status = response.status;
    error.payload = responsePayload;
    error.url = '/api/customers/';
    error.method = 'POST';
    throw error;
  }

  return responsePayload;
}

export async function listCustomers(session, params, onSessionUpdate) {
  const query = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) query.set(key, String(value));
  });
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return customerRequest(session, `/api/customers/${suffix}`, { method: 'GET' }, onSessionUpdate);
}

export async function getCustomer(session, id, onSessionUpdate) {
  return customerRequest(session, `/api/customers/${id}/`, { method: 'GET' }, onSessionUpdate);
}

export async function updateCustomer(session, id, payload, onSessionUpdate) {
  return customerRequest(session, `/api/customers/${id}/`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }, onSessionUpdate);
}

export async function patchCustomer(session, id, payload, onSessionUpdate) {
  return customerRequest(session, `/api/customers/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }, onSessionUpdate);
}

export async function deleteCustomer(session, id, onSessionUpdate) {
  return customerRequest(session, `/api/customers/${id}/`, {
    method: 'DELETE',
  }, onSessionUpdate);
}

async function customerRequest(session, path, options, onSessionUpdate) {
  return withMinimumApiDuration(() => performCustomerRequest(session, path, options, onSessionUpdate));
}

async function performCustomerRequest(session, path, options, onSessionUpdate) {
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
    const error = new Error(typeof payload?.detail === 'string' ? payload.detail : `Customer request failed (${response.status}).`);
    error.status = response.status;
    error.payload = payload;
    error.url = path;
    error.method = options?.method || 'GET';
    throw error;
  }
  return payload;
}
