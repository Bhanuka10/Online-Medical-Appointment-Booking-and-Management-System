import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

/** Access to the signed-in user and the login / register / logout actions. */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
