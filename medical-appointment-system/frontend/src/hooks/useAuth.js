import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

/**
 * Access to the signed-in user and the login / register / logout actions.
 * Must be used inside <AuthProvider>, otherwise it throws an error.
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}