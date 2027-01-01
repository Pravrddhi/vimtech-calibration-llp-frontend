import { withMinimumApiDuration } from './apiTiming';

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

async function performUserRequest(session, path, options = {}, onSessionUpdate) {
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

  const payload = await readPayload(response);

  if (!response.ok) {
    const defaultMessage =
      response.status === 401
        ? 'Session is no longer valid. Please log in again.'
        : response.status === 403
          ? 'You do not have permission to perform this action.'
          : response.status === 404
            ? 'User record not found.'
            : response.status >= 500
              ? 'A server error occurred. Please try again.'
              : `Request failed (${response.status}).`;

    const message =
      (typeof payload?.detail === 'string' && payload.detail) ||
      (typeof payload?.message === 'string' && payload.message) ||
      defaultMessage;

    const error = new Error(message);
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload;
}

export async function getUserTypes(session, onSessionUpdate) {
  return performUserRequest(
    session,
    '/api/users/user-types/',
    { method: 'GET' },
    onSessionUpdate,
  );
}

export async function createUser(
  session,
  { username, email, phone_number, user_type },
  onSessionUpdate,
) {
  const body = { username, email, phone_number };
  if (user_type !== undefined && user_type !== null && user_type !== '') {
    body.user_type = user_type;
  }

  return withMinimumApiDuration(() =>
    performUserRequest(
      session,
      '/api/users/',
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
      onSessionUpdate,
    ),
  );
}

export async function checkUsernameAvailability(session, username, onSessionUpdate) {
  const encoded = encodeURIComponent(String(username || '').trim());
  return performUserRequest(
    session,
    `/api/users/check-username/?username=${encoded}`,
    { method: 'GET' },
    onSessionUpdate,
  );
}

export async function getUsers(session, params, onSessionUpdate) {
  return withMinimumApiDuration(() =>
    performUserRequest(
      session,
      `/api/users/${buildQuery(params)}`,
      { method: 'GET' },
      onSessionUpdate,
    ),
  );
}

export async function getUserById(session, id, onSessionUpdate) {
  return withMinimumApiDuration(() =>
    performUserRequest(session, `/api/users/${id}/`, { method: 'GET' }, onSessionUpdate),
  );
}

export async function updateUser(session, id, payload, onSessionUpdate) {
  const allowed = {};
  if (payload && typeof payload === 'object') {
    ['email', 'phone_number', 'user_type'].forEach((key) => {
      if (Object.prototype.hasOwnProperty.call(payload, key)) {
        allowed[key] = payload[key];
      }
    });
  }

  return withMinimumApiDuration(() =>
    performUserRequest(
      session,
      `/api/users/${id}/`,
      {
        method: 'PATCH',
        body: JSON.stringify(allowed),
      },
      onSessionUpdate,
    ),
  );
}

export async function activateUser(session, id, onSessionUpdate) {
  return withMinimumApiDuration(() =>
    performUserRequest(
      session,
      `/api/users/${id}/activate/`,
      { method: 'PATCH' },
      onSessionUpdate,
    ),
  );
}

export async function deactivateUser(session, id, onSessionUpdate) {
  return withMinimumApiDuration(() =>
    performUserRequest(
      session,
      `/api/users/${id}/deactivate/`,
      { method: 'PATCH' },
      onSessionUpdate,
    ),
  );
}

export async function deleteUser(session, id, onSessionUpdate) {
  return withMinimumApiDuration(() =>
    performUserRequest(
      session,
      `/api/users/${id}/`,
      { method: 'DELETE' },
      onSessionUpdate,
    ),
  );
}

export async function resetUserPassword(session, id, onSessionUpdate) {
  return withMinimumApiDuration(() =>
    performUserRequest(
      session,
      `/api/users/${id}/reset-password/`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      },
      onSessionUpdate,
    ),
  );
}
