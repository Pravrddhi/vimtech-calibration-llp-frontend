import { createContext } from 'react';

const PermissionContext = createContext({
  user: null,
  permissions: null,
  isAuthenticated: false,
  isPermissionsLoading: true,
  permissionsLoaded: false,
  permissionsError: '',
  permissionsErrorStatus: null,
  can: () => false,
  loadPermissions: async () => false,
  refreshPermissions: async () => false,
  clearPermissions: () => {},
});

export default PermissionContext;

