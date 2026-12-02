/**
 * Authentication actions. Credentials are handled exclusively by Firebase
 * Authentication - a password is never placed in a SOAP message.
 */
import {
  EmailAuthProvider,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  deleteUser,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  verifyPasswordResetCode,
} from 'firebase/auth';
import { auth } from './firebase';

const MESSAGES = {
  'auth/invalid-credential': 'The email address or password is incorrect.',
  'auth/wrong-password': 'The email address or password is incorrect.',
  'auth/user-not-found': 'The email address or password is incorrect.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/user-disabled': 'This account has been deactivated. Please contact the hospital administration.',
  'auth/email-already-in-use': 'An account with this email address already exists. Try signing in instead.',
  'auth/weak-password': 'Choose a stronger password with at least 8 characters.',
  'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
  'auth/network-request-failed': 'The authentication service cannot be reached. Check your connection and try again.',
  'auth/requires-recent-login': 'For your security, please sign in again and retry.',
  'auth/expired-action-code': 'This link has expired. Please request a new one.',
  'auth/invalid-action-code': 'This link is invalid or has already been used. Please request a new one.',
};

/** Converts a Firebase Auth error into a message suitable for the user. */
export function authErrorMessage(error) {
  return MESSAGES[error?.code] || error?.message || 'Something went wrong. Please try again.';
}

export const authService = {
  signIn: (email, password) => signInWithEmailAndPassword(auth, email.trim(), password),

  createAccount: (email, password) => createUserWithEmailAndPassword(auth, email.trim(), password),

  signOut: () => signOut(auth),

  /** Removes a just-created sign-in account when the profile could not be saved. */
  async discardCurrentAccount() {
    if (auth.currentUser) await deleteUser(auth.currentUser).catch(() => signOut(auth));
  },

  sendPasswordReset: (email) => sendPasswordResetEmail(auth, email.trim()),

  /** Returns the email address the reset code was issued for. */
  verifyResetCode: (code) => verifyPasswordResetCode(auth, code),

  completePasswordReset: (code, newPassword) => confirmPasswordReset(auth, code, newPassword),

  /** Firebase requires a recent sign-in to change a password, so the current one is confirmed first. */
  async changePassword(currentPassword, newPassword) {
    const user = auth.currentUser;
    if (!user?.email) throw new Error('You are not signed in.');
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
    await updatePassword(user, newPassword);
  },
};
