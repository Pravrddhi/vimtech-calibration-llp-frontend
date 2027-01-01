import { useCallback, useEffect, useState } from 'react';
import { getUserTypes } from '../services/userService';

export default function useUserTypes({
  session,
  onSessionUpdate,
  onUnauthorized,
  onPasswordChangeRequired,
  enabled = true,
}) {
  const [options, setOptions] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(enabled));
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!enabled || !session?.access) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError('');
    try {
      const payload = await getUserTypes(session, onSessionUpdate);
      const list = Array.isArray(payload?.user_types) ? payload.user_types : [];
      const mapped = list
        .filter((item) => item && typeof item.code === 'string' && typeof item.name === 'string')
        .map((item) => ({ label: item.name, value: item.code }));
      setOptions(mapped);
    } catch (err) {
      if (err?.status === 401 && onUnauthorized) {
        onUnauthorized();
        return;
      }
      if (err?.status === 403) {
        const msg = String(err?.message || '').toLowerCase();
        if (msg.includes('password change is required') && onPasswordChangeRequired) {
          onPasswordChangeRequired(err);
          return;
        }
      }
      setOptions([]);
      setError(err?.message || 'Unable to load available user types.');
    } finally {
      setIsLoading(false);
    }
  }, [enabled, onPasswordChangeRequired, onSessionUpdate, onUnauthorized, session]);

  useEffect(() => {
    if (enabled) {
      load();
    }
  }, [enabled, session?.access]);

  return {
    options,
    isLoading,
    error,
    reload: load,
  };
}
