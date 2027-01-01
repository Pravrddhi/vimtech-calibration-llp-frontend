import { useContext } from 'react';
import PermissionContext from './PermissionContext';

export default function usePermissions() {
  return useContext(PermissionContext);
}

