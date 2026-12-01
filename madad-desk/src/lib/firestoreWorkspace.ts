import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase.ts';

export type BookmarkCategory =
  | 'eligibility'
  | 'policy_citation'
  | 'scam_alert'
  | 'kiosk_visit';

export type BookmarkStatus = 'active' | 'completed' | 'archived';

export interface UserPreferencesDoc {
  ownerId: string;
  preferredLang: 'en' | 'ur';
  preferredDistrict: string;
  voiceGuidanceEnabled: boolean;
  highContrastMode: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ReliefBookmarkDoc {
  id: string;
  ownerId: string;
  title: string;
  category: BookmarkCategory;
  district: string;
  status: BookmarkStatus;
  note: string;
  tags: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

const VALID_ID_RE = /^[a-zA-Z0-9_\-]+$/;

function assertValidUid(uid: string): void {
  if (!uid || uid.length > 128 || !VALID_ID_RE.test(uid)) {
    throw new Error('Invalid Firebase UID format.');
  }
}

function sanitizeTags(tags: string[]): string[] {
  return tags
    .map((t) => t.trim().slice(0, 32))
    .filter((t) => t.length >= 1)
    .slice(0, 5);
}

export async function saveUserPreferencesToFirestore(
  uid: string,
  input: {
    preferredLang: 'en' | 'ur';
    preferredDistrict: string;
    voiceGuidanceEnabled: boolean;
    highContrastMode: boolean;
  }
): Promise<void> {
  assertValidUid(uid);
  const path = `users/${uid}/private/preferences`;
  const ref = doc(db, 'users', uid, 'private', 'preferences');
  const cleanDistrict = input.preferredDistrict.trim().slice(0, 80) || 'Karachi South';
  const safeDistrict = cleanDistrict.length >= 2 ? cleanDistrict : 'Karachi South';

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        preferredLang: input.preferredLang,
        preferredDistrict: safeDistrict,
        voiceGuidanceEnabled: Boolean(input.voiceGuidanceEnabled),
        highContrastMode: Boolean(input.highContrastMode),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        preferredLang: input.preferredLang,
        preferredDistrict: safeDistrict,
        voiceGuidanceEnabled: Boolean(input.voiceGuidanceEnabled),
        highContrastMode: Boolean(input.highContrastMode),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeUserPreferences(
  uid: string,
  onData: (prefs: UserPreferencesDoc | null) => void,
  onError?: (err: Error) => void
): () => void {
  assertValidUid(uid);
  const path = `users/${uid}/private/preferences`;
  const ref = doc(db, 'users', uid, 'private', 'preferences');
  return onSnapshot(
    ref,
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserPreferencesDoc) : null);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export function subscribeUserBookmarks(
  uid: string,
  onData: (bookmarks: ReliefBookmarkDoc[]) => void,
  onError?: (err: Error) => void
): () => void {
  assertValidUid(uid);
  const path = `users/${uid}/bookmarks`;
  const q = query(
    collection(db, 'users', uid, 'bookmarks'),
    where('ownerId', '==', uid),
    orderBy('updatedAt', 'desc'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: ReliefBookmarkDoc[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ReliefBookmarkDoc, 'id'>),
      }));
      onData(rows);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export async function createReliefBookmark(
  uid: string,
  input: {
    title: string;
    category: BookmarkCategory;
    district: string;
    note: string;
    tags?: string[];
  }
): Promise<string> {
  assertValidUid(uid);
  const bookmarkId = `bm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${uid}/bookmarks/${bookmarkId}`;
  const title = input.title.trim().slice(0, 140);
  if (title.length < 2) {
    throw new Error('Bookmark title must be at least 2 characters.');
  }
  const district = (input.district.trim().slice(0, 80) || 'Karachi South');
  const safeDistrict = district.length >= 2 ? district : 'Karachi South';
  const note = input.note.trim().slice(0, 600);
  const tags = sanitizeTags(input.tags || []);

  try {
    await setDoc(doc(db, 'users', uid, 'bookmarks', bookmarkId), {
      ownerId: uid,
      title,
      category: input.category,
      district: safeDistrict,
      status: 'active',
      note,
      tags,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return bookmarkId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateBookmarkStatus(
  uid: string,
  bookmarkId: string,
  status: BookmarkStatus
): Promise<void> {
  assertValidUid(uid);
  assertValidUid(bookmarkId);
  const path = `users/${uid}/bookmarks/${bookmarkId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'bookmarks', bookmarkId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateBookmarkDetails(
  uid: string,
  bookmarkId: string,
  input: {
    title: string;
    category: BookmarkCategory;
    district: string;
    note: string;
    tags: string[];
  }
): Promise<void> {
  assertValidUid(uid);
  assertValidUid(bookmarkId);
  const path = `users/${uid}/bookmarks/${bookmarkId}`;
  const title = input.title.trim().slice(0, 140);
  if (title.length < 2) {
    throw new Error('Bookmark title must be at least 2 characters.');
  }
  const district = input.district.trim().slice(0, 80);
  const safeDistrict = district.length >= 2 ? district : 'Karachi South';
  try {
    await updateDoc(doc(db, 'users', uid, 'bookmarks', bookmarkId), {
      title,
      category: input.category,
      district: safeDistrict,
      note: input.note.trim().slice(0, 600),
      tags: sanitizeTags(input.tags),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteReliefBookmark(uid: string, bookmarkId: string): Promise<void> {
  assertValidUid(uid);
  assertValidUid(bookmarkId);
  const path = `users/${uid}/bookmarks/${bookmarkId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'bookmarks', bookmarkId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
