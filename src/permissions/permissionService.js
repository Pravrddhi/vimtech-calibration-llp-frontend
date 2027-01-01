import { withMinimumApiDuration } from '../services/apiTiming';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || "https://api.pravrddhi.in";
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

export async function fetchMyPermissions(session, onSessionUpdate) {
  return withMinimumApiDuration(() => performFetchPermissions(session, onSessionUpdate));
}

async function performFetchPermissions(session, onSessionUpdate) {
  if (!session?.access) {
    const error = new Error('Authentication credentials were not provided.');
    error.status = 401;
    throw error;
  }

  const request = (access) =>
    fetch(`${BASE_URL}/api/me/permissions/`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${access}`,
        Accept: 'application/json',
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
    const defaultMessage =
      response.status === 401
        ? 'Your session has expired. Please log in again.'
        : response.status === 403
          ? 'An active authenticated user is required.'
          : response.status >= 500
            ? 'A server error occurred while loading permissions.'
            : `Unable to load permissions (${response.status}).`;

    const message =
      (typeof payload?.detail === 'string' && payload.detail) ||
      (typeof payload?.message === 'string' && payload.message) ||
      defaultMessage;

    const error = new Error(message);
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  if (
    !payload ||
    typeof payload !== 'object' ||
    !payload.permissions ||
    typeof payload.permissions !== 'object' ||
    Array.isArray(payload.permissions)
  ) {
    const error = new Error('The permissions service returned an invalid response.');
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return {
    user: payload.user && typeof payload.user === 'object' ? payload.user : session.user,
    permissions: payload.permissions,
  };
}

