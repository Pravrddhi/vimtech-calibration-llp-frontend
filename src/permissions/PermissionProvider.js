import React, { useCallback, useMemo, useRef, useState } from 'react';
import PermissionContext from './PermissionContext';
import { fetchMyPermissions } from './permissionService';

export function checkPermission(permissions, moduleCode, actionCode) {
  if (!permissions || typeof permissions !== 'object') return false;
  if (!moduleCode || !actionCode) return false;
  return permissions?.[moduleCode]?.[actionCode] === true;
}

export default function PermissionProvider({
  children,
  onSessionUpdate,
  onUnauthorized,
  onInactiveUser,
  onPasswordChangeRequired,
}) {
  const [user, setUser] = useState(null);
  const [permissions, setPermissions] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isPermissionsLoading, setIsPermissionsLoading] = useState(false);
  const [permissionsLoaded, setPermissionsLoaded] = useState(false);
  const [permissionsError, setPermissionsError] = useState('');
  const [permissionsErrorStatus, setPermissionsErrorStatus] = useState(null);
  const activeSessionRef = useRef(null);
  const requestIdRef = useRef(0);

  const clearPermissions = useCallback(() => {
    requestIdRef.current += 1;
    activeSessionRef.current = null;
    setUser(null);
    setPermissions(null);
    setIsAuthenticated(false);
    setIsPermissionsLoading(false);
    setPermissionsLoaded(false);
    setPermissionsError('');
    setPermissionsErrorStatus(null);
  }, []);

  const loadPermissions = useCallback(
    async (session) => {
      if (!session?.access) {
        clearPermissions();
        return false;
      }

      const currentRequestId = requestIdRef.current + 1;
      requestIdRef.current = currentRequestId;
      activeSessionRef.current = session;
      setIsPermissionsLoading(true);
      setPermissionsLoaded(false);
      setPermissionsError('');
      setPermissionsErrorStatus(null);

      try {
        const result = await fetchMyPermissions(session, (updatedSession) => {
          activeSessionRef.current = updatedSession;
          if (onSessionUpdate) onSessionUpdate(updatedSession);
        });

        if (requestIdRef.current !== currentRequestId) {
          return false;
        }

        const mergedUser = {
          ...(session.user || {}),
          ...(result.user || {}),
        };

        setUser(mergedUser);
        setPermissions(result.permissions);
        setIsAuthenticated(true);
        setPermissionsLoaded(true);
        setPermissionsError('');
        setPermissionsErrorStatus(null);

        return true;
      } catch (error) {
        if (requestIdRef.current !== currentRequestId) {
          return false;
        }

        setPermissions(null);
        setPermissionsLoaded(false);
        setPermissionsError(
          error instanceof Error ? error.message : 'Unable to load permissions.',
        );
        setPermissionsErrorStatus(error?.status ?? null);

        if (error?.status === 401) {
          clearPermissions();
          if (onUnauthorized) onUnauthorized();
        } else if (error?.status === 403) {
          const isPasswordChangeRequired = String(error?.message || '')
            .toLowerCase()
            .includes('password change is required');
          if (isPasswordChangeRequired) {
            setPermissions(null);
            setPermissionsLoaded(false);
            setPermissionsError('');
            setPermissionsErrorStatus(null);
            if (onPasswordChangeRequired) onPasswordChangeRequired(error);
          } else {
            activeSessionRef.current = null;
            setIsAuthenticated(false);
            setUser(null);
            if (onInactiveUser) onInactiveUser(error);
          }
        } else {
          // Preserve valid session on temporary network/server errors so user can retry
          setIsAuthenticated(true);
          setUser(session.user || null);
        }

        return false;
      } finally {
        if (requestIdRef.current === currentRequestId) {
          setIsPermissionsLoading(false);
        }
      }
    },
    [clearPermissions, onInactiveUser, onPasswordChangeRequired, onSessionUpdate, onUnauthorized],
  );

  const refreshPermissions = useCallback(
    async (overrideSession) => {
      const targetSession = overrideSession || activeSessionRef.current;
      if (!targetSession?.access) return false;
      return loadPermissions(targetSession);
    },
    [loadPermissions],
  );

  const can = useCallback(
    (moduleCode, actionCode) => {
      if (!permissionsLoaded || isPermissionsLoading) return false;
      return checkPermission(permissions, moduleCode, actionCode);
    },
    [isPermissionsLoading, permissions, permissionsLoaded],
  );

  const value = useMemo(
    () => ({
      user,
      permissions,
      isAuthenticated,
      isPermissionsLoading,
      loading: isPermissionsLoading,
      permissionsLoaded,
      permissionsError,
      permissionsErrorStatus,
      can,
      loadPermissions,
      refreshPermissions,
      clearPermissions,
    }),
    [
      user,
      permissions,
      isAuthenticated,
      isPermissionsLoading,
      permissionsLoaded,
      permissionsError,
      permissionsErrorStatus,
      can,
      loadPermissions,
      refreshPermissions,
      clearPermissions,
    ],
  );

  return (
    <PermissionContext.Provider value={value}>
      {children}
    </PermissionContext.Provider>
  );
}

