/**
 * Authentication state for the whole application.
 *
 * Firebase Authentication knows WHO is signed in; the SOAP operation
 * ValidateUser tells us their ROLE and profile (decided by the server).
 * `user` is therefore only set once the backend has confirmed the token.
 */
import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { toast } from 'sonner';
import { auth } from '../services/firebase';
import { authService } from '../services/authService';
import { authApi } from '../services/api';
import { configureSoapAuth } from '../services/soapClient';

export const AuthContext = createContext(null);

const SIGNED_OUT = { status: 'ready', user: null, needsProfile: false, error: null };

export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, needsProfile: false, error: null });
  // While login() / register() run they own the state; the listener below stays quiet.
  const busy = useRef(false);

  /** Asks the backend who the signed-in Firebase user is. */
  const fetchIdentity = useCallback(async (recordLogin = false) => {
    try {
      const response = await authApi.validateUser(recordLogin);
      return { status: 'ready', user: response.user, needsProfile: false, error: null };
    } catch (error) {
      // Signed in with Firebase, but registration was never completed.
      if (error.code === 'PROFILE_NOT_FOUND') return { status: 'ready', user: null, needsProfile: true, error: null };
      throw error;
    }
  }, []);

  useEffect(() => {
    configureSoapAuth({
      getToken: async (forceRefresh) => (auth.currentUser ? auth.currentUser.getIdToken(forceRefresh) : null),
      onExpired: (error) => {
        if (!auth.currentUser) return;
        authService.signOut();
        toast.error(error?.code === 'ACCOUNT_DISABLED' ? error.message : 'Your session has expired. Please sign in again.');
      },
    });

    return onAuthStateChanged(auth, async (firebaseUser) => {
      if (busy.current) return;
      if (!firebaseUser) {
        setState(SIGNED_OUT);
        return;
      }
      try {
        setState(await fetchIdentity());
      } catch (error) {
        // Backend unreachable: stay signed out in the UI but explain why.
        setState({ ...SIGNED_OUT, error: error.message });
      }
    });
  }, [fetchIdentity]);

  const login = useCallback(
    async (email, password) => {
      busy.current = true;
      try {
        await authService.signIn(email, password);
        const next = await fetchIdentity(true);
        setState(next);
        return next;
      } catch (error) {
        await authService.signOut().catch(() => {});
        setState(SIGNED_OUT);
        throw error;
      } finally {
        busy.current = false;
      }
    },
    [fetchIdentity],
  );

  /** Creates the Firebase account, then the patient profile through SOAP. */
  const register = useCallback(async ({ email, password, ...profile }) => {
    busy.current = true;
    try {
      await authService.createAccount(email, password);
      try {
        const response = await authApi.registerPatient(profile);
        setState({ status: 'ready', user: response.user, needsProfile: false, error: null });
        return response.user;
      } catch (error) {
        // Do not leave a sign-in account without a profile behind.
        await authService.discardCurrentAccount();
        setState(SIGNED_OUT);
        throw error;
      }
    } finally {
      busy.current = false;
    }
  }, []);

  /** For accounts that exist in Firebase but have no profile yet. */
  const completeProfile = useCallback(async (profile) => {
    const response = await authApi.registerPatient(profile);
    setState({ status: 'ready', user: response.user, needsProfile: false, error: null });
    return response.user;
  }, []);

  const logout = useCallback(async () => {
    await authService.signOut();
    setState(SIGNED_OUT);
  }, []);

  /** Re-reads the profile after it was edited. */
  const refreshUser = useCallback(async () => {
    if (!auth.currentUser) return;
    setState(await fetchIdentity());
  }, [fetchIdentity]);

  const value = useMemo(
    () => ({
      ...state,
      loading: state.status === 'loading',
      isAuthenticated: Boolean(state.user),
      login,
      register,
      completeProfile,
      logout,
      refreshUser,
    }),
    [state, login, register, completeProfile, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
