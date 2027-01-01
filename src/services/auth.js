import { withMinimumApiDuration } from './apiTiming';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || "https://api.pravrddhi.in";
const BASE_URL = API_BASE_URL.replace(/\/+$/, '');

export async function loginWithPassword(username, password) {
  return withMinimumApiDuration(() => performLogin(username, password));
}

async function performLogin(username, password) {
  const response = await fetch(`${BASE_URL}/api/login/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ username, password }),
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The login service returned an unreadable response.');
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('The login service returned an invalid response.');
  }

  if (!response.ok) {
    const message =
      (typeof payload.message === 'string' && payload.message) ||
      (typeof payload.detail === 'string' && payload.detail) ||
      `Login failed (${response.status}).`;
    throw new Error(message);
  }

  if (
    typeof payload.message !== 'string' ||
    !payload.user ||
    typeof payload.user !== 'object' ||
    typeof payload.access !== 'string' ||
    typeof payload.refresh !== 'string'
  ) {
    throw new Error('The login service returned an invalid response.');
  }

  const mustChangePassword =
    payload.must_change_password === true ||
    payload.user.must_change_password === true;

  return {
    message: payload.message,
    user: {
      ...payload.user,
      must_change_password: mustChangePassword,
    },
    access: payload.access,
    refresh: payload.refresh,
    must_change_password: mustChangePassword,
  };
}

export async function changePasswordFirstLogin(session, { new_password, confirm_password }) {
  return withMinimumApiDuration(() =>
    performChangePassword(session, { new_password, confirm_password }),
  );
}

async function performChangePassword(session, { new_password, confirm_password }) {
  if (!session?.access) {
    const error = new Error('Your session has expired. Please log in again.');
    error.status = 401;
    throw error;
  }

  const response = await fetch(`${BASE_URL}/api/accounts/change-password/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.access}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ new_password, confirm_password }),
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const defaultMessage =
      response.status === 401
        ? 'Your session has expired. Please log in again.'
        : response.status === 403
          ? 'You do not have permission to change this password.'
          : response.status >= 500
            ? 'A server error occurred. Please try again.'
            : `Unable to update password (${response.status}).`;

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
    typeof payload.access !== 'string' ||
    typeof payload.refresh !== 'string'
  ) {
    const error = new Error('The password service returned an invalid response.');
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return {
    message:
      typeof payload.message === 'string'
        ? payload.message
        : 'Password updated successfully.',
    must_change_password: payload.must_change_password === true,
    access: payload.access,
    refresh: payload.refresh,
  };
}
