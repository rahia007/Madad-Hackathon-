import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { auth } from '../lib/firebase.ts';
import { getMemoryAuthToken, setMemoryAuthToken } from '../lib/apiClient.ts';
import {
  ReliefBookmarkDoc,
  subscribeUserBookmarks,
  subscribeUserPreferences,
  UserPreferencesDoc,
} from '../lib/firestoreWorkspace.ts';

interface FirebaseContextValue {
  firebaseUser: FirebaseUser | null;
  isAuthReady: boolean;
  isFirestoreLive: boolean;
  preferences: UserPreferencesDoc | null;
  bookmarks: ReliefBookmarkDoc[];
  firestoreError: string | null;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  firebaseUser: null,
  isAuthReady: false,
  isFirestoreLive: false,
  preferences: null,
  bookmarks: [],
  firestoreError: null,
});

export function useFirebaseWorkspace(): FirebaseContextValue {
  return useContext(FirebaseContext);
}

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [preferences, setPreferences] = useState<UserPreferencesDoc | null>(null);
  const [bookmarks, setBookmarks] = useState<ReliefBookmarkDoc[]>([]);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      setIsAuthReady(true);
      if (fbUser) {
        try {
          const existingToken = getMemoryAuthToken();
          if (!existingToken || !existingToken.startsWith('md_')) {
            const token = await fbUser.getIdToken();
            setMemoryAuthToken(token);
          }
        } catch {
          // ignore transient token refresh failure
        }
      } else {
        setPreferences(null);
        setBookmarks([]);
        setFirestoreError(null);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!isAuthReady || !firebaseUser) {
      return;
    }
    setFirestoreError(null);

    const unsubPrefs = subscribeUserPreferences(
      firebaseUser.uid,
      (prefs) => setPreferences(prefs),
      (err) => setFirestoreError(err.message)
    );

    const unsubBookmarks = subscribeUserBookmarks(
      firebaseUser.uid,
      (list) => setBookmarks(list),
      (err) => setFirestoreError(err.message)
    );

    return () => {
      unsubPrefs();
      unsubBookmarks();
    };
  }, [isAuthReady, firebaseUser?.uid]);

  return (
    <FirebaseContext.Provider
      value={{
        firebaseUser,
        isAuthReady,
        isFirestoreLive: Boolean(isAuthReady && firebaseUser),
        preferences,
        bookmarks,
        firestoreError,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};
