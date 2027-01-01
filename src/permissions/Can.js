import usePermissions from './usePermissions';

export default function Can({ module: moduleCode, action: actionCode, fallback = null, children }) {
  const { can, isPermissionsLoading, permissionsLoaded } = usePermissions();

  if (isPermissionsLoading || !permissionsLoaded) {
    return null;
  }

  return can(moduleCode, actionCode) ? children : fallback;
}

