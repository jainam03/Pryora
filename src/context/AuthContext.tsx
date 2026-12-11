/**
 * PRYORA Authentication Context
 *
 * Manages:
 * - Email/password registration & sign-in
 * - Cryptographically verified Google Sign-In (sends Firebase ID token to backend)
 * - Ephemeral guest quick-start & live demo sandbox
 * - Server-side session revocation + client offline cache purge on sign-out
 * - Permanent account deletion
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User } from '../types';
import { safeSetItem } from '../lib/storage';
import {
  apiRequest,
  getStoredToken,
  setStoredToken,
  setActiveApiUserId,
  clearOfflineUserData,
} from '../lib/api';
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import {
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  reload,
  updateProfile as updateFirebaseProfile,
  updatePassword as updateFirebasePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  deleteUser,
  signOut as fbSignOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import { createOrUpdateUserProfile, deleteUserProfileDoc } from '../services/firestoreService';

export function mapAuthError(err: any, fallback = 'Authentication failed. Please try again.'): string {
  const code = err?.code;
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in or resetting your password.';
    case 'auth/weak-password':
      return 'Choose a stronger password with at least 8 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please check your details and try again.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'This site is not authorized for Google Sign-In. For local development, add localhost to Firebase Console → Authentication → Settings → Authorized domains, then reload PRYORA.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google Sign-In was cancelled before completion.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection and try again.';
    case 'auth/requires-recent-login':
      return 'For your security, please sign out and sign back in before completing this action.';
    default:
      return err?.message || fallback;
  }
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  firebaseUser: FirebaseUser | null;
  isFirebaseAuth: boolean;
  isDemoUser: boolean;
  isLoading: boolean;
  emailVerificationPending: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginDemo: () => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  quickStart: (email?: string, displayName?: string) => Promise<void>;
  register: (email: string, password: string, displayName?: string, currency?: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshEmailVerification: () => Promise<void>;
  cancelEmailVerification: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logoutAllDevices: () => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  updateProfile: (data: Partial<User>) => Promise<void>;
  completeOnboarding: (data: any) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [token, setToken] = useState<string | null>(getStoredToken());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [emailVerificationPending, setEmailVerificationPending] = useState(false);

  const isFirebaseAuth = Boolean(firebaseUser);
  const isDemoUser = user?.email === 'demo@pryora.app';

  const applyAuthenticatedSession = useCallback((nextToken: string, nextUser: User) => {
    setActiveApiUserId(nextUser.id);
    setStoredToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
    if (nextUser.onboarding_completed) {
      safeSetItem(`pryora_onboarding_done_${nextUser.email || nextUser.id}`, '1');
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const currentToken = getStoredToken();
    if (!currentToken) {
      setUser(null);
      setActiveApiUserId(null);
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiRequest<{ user: User }>('/api/auth/me');
      setActiveApiUserId(data.user.id);
      setUser(data.user);
    } catch {
      setStoredToken(null);
      clearOfflineUserData();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let unsubscribe = () => {};
    if (isFirebaseConfigured && auth) {
      unsubscribe = onAuthStateChanged(auth, async fbUser => {
        setFirebaseUser(fbUser);
        const requiresEmailVerification = Boolean(
          fbUser &&
          !fbUser.emailVerified &&
          fbUser.providerData.some(provider => provider.providerId === 'password')
        );
        setEmailVerificationPending(requiresEmailVerification);
        if (requiresEmailVerification) {
          setIsLoading(false);
          return;
        }
        if (fbUser && !getStoredToken()) {
          try {
            const idToken = await fbUser.getIdToken();
            const res = await apiRequest<{ token: string; user: User }>('/api/auth/firebase-login', {
              method: 'POST',
              body: JSON.stringify({ idToken }),
            });
            applyAuthenticatedSession(res.token, res.user);

            await createOrUpdateUserProfile({
              uid: fbUser.uid,
              email: fbUser.email,
              displayName: fbUser.displayName,
              photoURL: fbUser.photoURL,
            });
          } catch (err) {
            console.error('Firebase session synchronization error:', err);
          }
        }
        setIsLoading(false);
      });
    }

    refreshUser();

    const handleUnauthorized = () => {
      setUser(null);
      setToken(null);
      setFirebaseUser(null);
      clearOfflineUserData();
    };

    window.addEventListener('pryora:unauthorized', handleUnauthorized);
    return () => {
      unsubscribe();
      window.removeEventListener('pryora:unauthorized', handleUnauthorized);
    };
  }, [refreshUser, applyAuthenticatedSession]);

  const loginWithGoogle = async () => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Google Sign-In is not configured. Please set up Firebase environment variables.');
    }
    setIsLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const fbUser = result.user;
      setFirebaseUser(fbUser);

      // Obtain signed cryptographic Firebase ID token for server-side verification
      const idToken = await fbUser.getIdToken(true);

      const res = await apiRequest<{ token: string; user: User }>('/api/auth/firebase-login', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });

      applyAuthenticatedSession(res.token, res.user);

      await createOrUpdateUserProfile({
        uid: fbUser.uid,
        email: fbUser.email,
        displayName: fbUser.displayName,
        photoURL: fbUser.photoURL,
      });
    } catch (err: any) {
      console.error('Google Sign-in failed:', err);
      throw new Error(mapAuthError(err, 'Google Sign-In did not complete. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  const quickStart = async (email?: string, displayName?: string) => {
    setIsLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/quick-start', {
        method: 'POST',
        body: JSON.stringify({ email, displayName }),
      });
      applyAuthenticatedSession(res.token, res.user);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    const normalizedEmail = email.trim().toLowerCase();

    // Shared demo account always authenticates via PRYORA backend
    if (normalizedEmail === 'demo@pryora.app') {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: normalizedEmail, password }),
      });
      applyAuthenticatedSession(res.token, res.user);
      return;
    }

    // 1. Primary Firebase Auth flow when Firebase is configured
    if (isFirebaseConfigured && auth) {
      try {
        const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
        if (!cred.user.emailVerified) {
          setFirebaseUser(cred.user);
          setEmailVerificationPending(true);
          return;
        }
        const idToken = await cred.user.getIdToken(true);
        const res = await apiRequest<{ token: string; user: User }>('/api/auth/firebase-login', {
          method: 'POST',
          body: JSON.stringify({ idToken }),
        });
        setEmailVerificationPending(false);
        applyAuthenticatedSession(res.token, res.user);
        await createOrUpdateUserProfile({
          uid: cred.user.uid,
          email: cred.user.email,
          displayName: cred.user.displayName,
          photoURL: cred.user.photoURL,
        });
        return;
      } catch (fbErr: any) {
        // Only fall back to legacy backend login when Firebase has no matching credential
        if (fbErr?.code !== 'auth/user-not-found' && fbErr?.code !== 'auth/invalid-credential') {
          throw new Error(mapAuthError(fbErr));
        }
      }
    }

    // 2. Backend SQLite Auth (fallback for legacy accounts or non-Firebase deployments)
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: normalizedEmail, password }),
      });
      applyAuthenticatedSession(res.token, res.user);
    } catch (backendErr: any) {
      throw new Error(backendErr?.message || 'Incorrect email or password. Please check your details and try again.');
    }
  };

  const loginDemo = async () => {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/demo', {
      method: 'POST',
    });
    applyAuthenticatedSession(res.token, res.user);
  };

  const register = async (
    email: string,
    password: string,
    displayName?: string,
    currency: string = 'INR'
  ) => {
    if (isFirebaseConfigured && auth) {
      const credential = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      if (displayName?.trim()) {
        await updateFirebaseProfile(credential.user, { displayName: displayName.trim().slice(0, 80) });
      }
      await sendEmailVerification(credential.user);
      setFirebaseUser(credential.user);
      setEmailVerificationPending(true);
      return;
    }

    const res = await apiRequest<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, displayName, currency }),
    });
    applyAuthenticatedSession(res.token, res.user);
  };

  const resendVerificationEmail = async () => {
    const currentUser = auth?.currentUser;
    if (!currentUser || currentUser.emailVerified) {
      throw new Error('Sign in again to request another verification email.');
    }
    await sendEmailVerification(currentUser);
  };

  const refreshEmailVerification = async () => {
    const currentUser = auth?.currentUser;
    if (!currentUser) throw new Error('Your sign-in expired. Please sign in again.');
    await reload(currentUser);
    if (!currentUser.emailVerified) {
      throw new Error('Your email is not verified yet. Open the link in your email, then try again.');
    }
    const idToken = await currentUser.getIdToken(true);
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/firebase-login', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
    setEmailVerificationPending(false);
    applyAuthenticatedSession(res.token, res.user);
  };

  const resetPassword = async (email: string) => {
    if (!auth) throw new Error('Password recovery is unavailable until Firebase is configured.');
    await sendPasswordResetEmail(auth, email.trim().toLowerCase());
  };

  const cancelEmailVerification = async () => {
    if (auth?.currentUser) await fbSignOut(auth);
    setFirebaseUser(null);
    setEmailVerificationPending(false);
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    if (newPassword.length < 8) {
      throw new Error('New password must be at least 8 characters long.');
    }

    const fbCurrent = auth?.currentUser;
    const isPasswordProvider = fbCurrent?.providerData?.some(p => p.providerId === 'password');

    if (fbCurrent && isPasswordProvider && fbCurrent.email) {
      try {
        const cred = EmailAuthProvider.credential(fbCurrent.email, currentPassword);
        await reauthenticateWithCredential(fbCurrent, cred);
        await updateFirebasePassword(fbCurrent, newPassword);
        return;
      } catch (err: any) {
        throw new Error(mapAuthError(err, 'Could not update your password.'));
      }
    }

    await apiRequest<{ message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  };

  const logoutAllDevices = async () => {
    const currentToken = getStoredToken();
    if (currentToken) {
      await apiRequest<{ message: string }>('/api/auth/logout-all', {
        method: 'POST',
      });
    }
    if (auth) {
      try {
        await fbSignOut(auth);
      } catch {
        // Ignore
      }
    }
    setStoredToken(null);
    clearOfflineUserData();
    setToken(null);
    setUser(null);
    setFirebaseUser(null);
    setEmailVerificationPending(false);
  };

  const logout = async () => {
    const currentToken = getStoredToken();
    if (currentToken) {
      try {
        // Revoke session token server-side
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${currentToken}` },
        });
      } catch {
        // Proceed with local cleanup even if offline
      }
    }

    if (auth) {
      try {
        await fbSignOut(auth);
      } catch {
        // Ignore fbSignOut errors if not signed in with Firebase
      }
    }

    setStoredToken(null);
    clearOfflineUserData();
    setToken(null);
    setUser(null);
    setFirebaseUser(null);
    setEmailVerificationPending(false);
  };

  const deleteAccount = async () => {
    await apiRequest<{ message: string }>('/api/auth/account', {
      method: 'DELETE',
    });

    if (firebaseUser) {
      await deleteUserProfileDoc(firebaseUser.uid);
      if (auth?.currentUser) {
        try {
          await deleteUser(auth.currentUser);
        } catch {
          // If Firebase requires recent login, sign out cleanly
          try {
            await fbSignOut(auth);
          } catch {
            // Ignore
          }
        }
      }
    }

    setStoredToken(null);
    clearOfflineUserData();
    setToken(null);
    setUser(null);
    setFirebaseUser(null);
    setEmailVerificationPending(false);
  };

  const updateProfile = async (data: Partial<User>) => {
    const res = await apiRequest<{ user: User }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    setUser(res.user);
  };

  const completeOnboarding = async (data: any) => {
    const res = await apiRequest<{ user: User }>('/api/auth/onboarding', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    safeSetItem(`pryora_onboarding_done_${res.user.email || res.user.id}`, '1');
    setUser(res.user);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        firebaseUser,
        isFirebaseAuth,
        isDemoUser,
        isLoading,
        emailVerificationPending,
        login,
        loginDemo,
        loginWithGoogle,
        quickStart,
        register,
        resendVerificationEmail,
        refreshEmailVerification,
        cancelEmailVerification,
        resetPassword,
        changePassword,
        logoutAllDevices,
        logout,
        deleteAccount,
        updateProfile,
        completeOnboarding,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
