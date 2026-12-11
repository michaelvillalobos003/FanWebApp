import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  FIREBASE_PROJECT_ID,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import { AppView, ScoutUser, ScoutingNote } from '../types/statcast';

const SESSION_KEY = 'statcast_lab_session_v1';
const FAVORITES_PREFIX = 'statcast_lab_favorites_v1_';
const NOTES_PREFIX = 'statcast_lab_notes_v1_';
const DEMO_SEEDED_KEY = 'statcast_lab_demo_seeded_v1';
const WORKSPACE_KEY = 'baseball_workspace_state_v1';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const VALID_VIEWS: AppView[] = ['clubhouse', 'players', 'profile', 'matchup', 'watchlist'];

export interface WorkspaceState {
  activeView: AppView;
  selectedPlayerId: string;
  matchupPlayerAId: string;
  matchupPlayerBId: string;
  triviaIndex: number;
}

const DEFAULT_WORKSPACE: WorkspaceState = {
  activeView: 'clubhouse',
  selectedPlayerId: 'shohei-ohtani',
  matchupPlayerAId: 'shohei-ohtani',
  matchupPlayerBId: 'aaron-judge',
  triviaIndex: 0,
};

const DEMO_USER: ScoutUser = {
  id: 'demo-scout-001',
  email: 'scout@baseball.app',
  name: 'Demo Scout',
  isDemo: true,
  emailVerified: true,
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore localStorage quota issues
  }
}

function isSafeId(id: string): boolean {
  return id.length >= 1 && id.length <= 128 && SAFE_ID_REGEX.test(id);
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return new Date().toISOString();
}

export function getWorkspaceState(): WorkspaceState {
  const saved = readJson<Partial<WorkspaceState>>(WORKSPACE_KEY, {});
  return {
    activeView:
      saved.activeView && VALID_VIEWS.includes(saved.activeView)
        ? saved.activeView
        : DEFAULT_WORKSPACE.activeView,
    selectedPlayerId:
      saved.selectedPlayerId && isSafeId(saved.selectedPlayerId)
        ? saved.selectedPlayerId
        : DEFAULT_WORKSPACE.selectedPlayerId,
    matchupPlayerAId:
      saved.matchupPlayerAId && isSafeId(saved.matchupPlayerAId)
        ? saved.matchupPlayerAId
        : DEFAULT_WORKSPACE.matchupPlayerAId,
    matchupPlayerBId:
      saved.matchupPlayerBId && isSafeId(saved.matchupPlayerBId)
        ? saved.matchupPlayerBId
        : DEFAULT_WORKSPACE.matchupPlayerBId,
    triviaIndex:
      typeof saved.triviaIndex === 'number' && Number.isInteger(saved.triviaIndex) && saved.triviaIndex >= 0
        ? saved.triviaIndex
        : 0,
  };
}

export function saveWorkspaceState(patch: Partial<WorkspaceState>): void {
  const current = getWorkspaceState();
  writeJson(WORKSPACE_KEY, { ...current, ...patch });
}

export async function loadRemoteWorkspaceState(userId: string): Promise<WorkspaceState | null> {
  const fbUser = auth.currentUser;
  if (!fbUser || fbUser.uid !== userId || userId === DEMO_USER.id) return null;

  const docPath = `users/${userId}/workspace/state`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'workspace', 'state'));
    if (!snap.exists()) return null;
    const data = snap.data();
    const next: WorkspaceState = {
      activeView: VALID_VIEWS.includes(data.activeView) ? data.activeView : 'clubhouse',
      selectedPlayerId:
        typeof data.selectedPlayerId === 'string' && isSafeId(data.selectedPlayerId)
          ? data.selectedPlayerId
          : DEFAULT_WORKSPACE.selectedPlayerId,
      matchupPlayerAId:
        typeof data.matchupPlayerAId === 'string' && isSafeId(data.matchupPlayerAId)
          ? data.matchupPlayerAId
          : DEFAULT_WORKSPACE.matchupPlayerAId,
      matchupPlayerBId:
        typeof data.matchupPlayerBId === 'string' && isSafeId(data.matchupPlayerBId)
          ? data.matchupPlayerBId
          : DEFAULT_WORKSPACE.matchupPlayerBId,
      triviaIndex:
        typeof data.triviaIndex === 'number' && Number.isInteger(data.triviaIndex) && data.triviaIndex >= 0
          ? data.triviaIndex
          : 0,
    };
    writeJson(WORKSPACE_KEY, next);
    return next;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, docPath);
  }
}

export async function saveRemoteWorkspaceState(userId: string, state: WorkspaceState): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || fbUser.uid !== userId || !fbUser.emailVerified || userId === DEMO_USER.id) {
    return;
  }
  if (
    !isSafeId(state.selectedPlayerId) ||
    !isSafeId(state.matchupPlayerAId) ||
    !isSafeId(state.matchupPlayerBId)
  ) {
    return;
  }

  const docPath = `users/${userId}/workspace/state`;
  try {
    const ref = doc(db, 'users', userId, 'workspace', 'state');
    await setDoc(ref, {
      userId,
      activeView: VALID_VIEWS.includes(state.activeView) ? state.activeView : 'clubhouse',
      selectedPlayerId: state.selectedPlayerId.slice(0, 128),
      matchupPlayerAId: state.matchupPlayerAId.slice(0, 128),
      matchupPlayerBId: state.matchupPlayerBId.slice(0, 128),
      triviaIndex: Math.max(0, Math.floor(state.triviaIndex)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}

function seedDemoDataIfNeeded(): void {
  if (localStorage.getItem(DEMO_SEEDED_KEY)) return;
  const favKey = `${FAVORITES_PREFIX}${DEMO_USER.id}`;
  const notesKey = `${NOTES_PREFIX}${DEMO_USER.id}`;

  if (!localStorage.getItem(favKey)) {
    writeJson<string[]>(favKey, ['shohei-ohtani', 'paul-skenes', 'bobby-witt-jr']);
  }

  if (!localStorage.getItem(notesKey)) {
    const now = new Date().toISOString();
    writeJson<ScoutingNote[]>(notesKey, [
      {
        id: 'note-seed-1',
        userId: DEMO_USER.id,
        playerId: 'shohei-ohtani',
        content: 'Generates elite bat speed on inner-third fastballs; 21.5% barrel rate leads the NL.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'note-seed-2',
        userId: DEMO_USER.id,
        playerId: 'paul-skenes',
        content: 'Splinker tunnels cleanly off 102 MPH four-seamer; 34.8% whiff rate holds late in starts.',
        createdAt: now,
        updatedAt: now,
      },
    ]);
  }

  localStorage.setItem(DEMO_SEEDED_KEY, '1');
}

function mapFirebaseUser(fbUser: User): ScoutUser {
  const fallbackName = fbUser.email?.split('@')[0] || 'Scout';
  return {
    id: fbUser.uid,
    email: fbUser.email ?? '',
    name: (fbUser.displayName?.trim() || fallbackName).slice(0, 120),
    isDemo: false,
    emailVerified: fbUser.emailVerified,
    photoURL: fbUser.photoURL ?? undefined,
  };
}

const inFlightProfileSyncs = new Map<string, Promise<void>>();

async function syncUserProfile(fbUser: User): Promise<void> {
  if (!fbUser.emailVerified || !isSafeId(fbUser.uid)) return;

  const existingPromise = inFlightProfileSyncs.get(fbUser.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const runSync = (async () => {
    const email = (fbUser.email ?? '').trim().slice(0, 254);
    if (email.length < 3) return;

    const displayName = (fbUser.displayName?.trim() || email.split('@')[0] || 'Scout').slice(0, 120);
    const photoURL = fbUser.photoURL?.trim().slice(0, 500);
    const docPath = `users/${fbUser.uid}`;
    const ref = doc(db, 'users', fbUser.uid);

    let exists = false;
    try {
      const snap = await getDoc(ref);
      exists = snap.exists();
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, docPath);
    }

    if (!exists) {
      try {
        await setDoc(ref, {
          uid: fbUser.uid,
          displayName,
          email,
          ...(photoURL ? { photoURL } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, docPath);
      }
    } else {
      try {
        await updateDoc(ref, {
          displayName,
          email,
          ...(photoURL ? { photoURL } : {}),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, docPath);
      }
    }
  })().finally(() => {
    inFlightProfileSyncs.delete(fbUser.uid);
  });

  inFlightProfileSyncs.set(fbUser.uid, runSync);
  return runSync;
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `Domain "${host}" is not authorized yet in Firebase Console (${FIREBASE_PROJECT_ID}). Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`;
    }
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by the browser. Allow popups and try again.';
    case 'auth/operation-not-allowed':
      return `Email/Password login is not enabled yet in Firebase Console (${FIREBASE_PROJECT_ID}). Use Continue with Google, or enable Email/Password under Firebase Console → Authentication → Sign-in method.`;
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try logging in instead.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a moment and try again.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed.';
  }
}

export function subscribeToAuthChanges(callback: (user: ScoutUser | null) => void): () => void {
  return onAuthStateChanged(auth, (fbUser) => {
    if (fbUser) {
      localStorage.removeItem(SESSION_KEY);
      if (fbUser.emailVerified) {
        void syncUserProfile(fbUser).catch(() => {});
      }
      callback(mapFirebaseUser(fbUser));
    } else {
      const localDemo = readJson<ScoutUser | null>(SESSION_KEY, null);
      callback(localDemo?.isDemo ? localDemo : null);
    }
  });
}

export async function getSessionUser(): Promise<ScoutUser | null> {
  await auth.authStateReady();
  const fbUser = auth.currentUser;
  if (fbUser) {
    return mapFirebaseUser(fbUser);
  }
  const localSession = readJson<ScoutUser | null>(SESSION_KEY, null);
  return localSession?.isDemo ? localSession : null;
}

export async function signInWithGoogle(): Promise<ScoutUser> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    localStorage.removeItem(SESSION_KEY);
    await syncUserProfile(result.user);
    return mapFirebaseUser(result.user);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function signInDemoScout(): Promise<ScoutUser> {
  if (auth.currentUser) {
    await signOut(auth);
  }
  seedDemoDataIfNeeded();
  writeJson(SESSION_KEY, DEMO_USER);
  return DEMO_USER;
}

export async function signInWithEmail(email: string, password: string): Promise<ScoutUser> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Enter a valid email address.');
  }
  if (!password) {
    throw new Error('Enter your password.');
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    localStorage.removeItem(SESSION_KEY);
    if (cred.user.emailVerified) {
      await syncUserProfile(cred.user);
    }
    return mapFirebaseUser(cred.user);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string
): Promise<ScoutUser> {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (cleanName.length < 2) {
    throw new Error('Enter your name (at least 2 characters).');
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Enter a valid email address.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    await updateProfile(cred.user, { displayName: cleanName.slice(0, 120) });
    await sendEmailVerification(cred.user).catch(() => {});
    localStorage.removeItem(SESSION_KEY);
    return mapFirebaseUser(cred.user);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function resendVerificationEmail(): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser) {
    throw new Error('Log in first to resend verification email.');
  }
  await sendEmailVerification(fbUser);
}

export async function signOutUser(): Promise<void> {
  if (auth.currentUser) {
    await signOut(auth);
  }
  localStorage.removeItem(SESSION_KEY);
}

export async function getFavorites(userId: string): Promise<string[]> {
  const fbUser = auth.currentUser;
  if (fbUser && fbUser.uid === userId && userId !== DEMO_USER.id) {
    const colPath = `users/${userId}/favorites`;
    try {
      const q = query(
        collection(db, 'users', userId, 'favorites'),
        where('userId', '==', userId),
        limit(200)
      );
      const snap = await getDocs(q);
      const ids = snap.docs.map((d) => d.id);
      writeJson(`${FAVORITES_PREFIX}${userId}`, ids);
      return ids;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
  }

  return readJson<string[]>(`${FAVORITES_PREFIX}${userId}`, []);
}

export async function toggleFavorite(
  userId: string,
  playerId: string
): Promise<{ favorites: string[]; added: boolean }> {
  if (!isSafeId(playerId)) {
    throw new Error('Invalid player identifier.');
  }

  const current = await getFavorites(userId);
  const exists = current.includes(playerId);
  const fbUser = auth.currentUser;

  if (fbUser && fbUser.uid === userId && userId !== DEMO_USER.id) {
    if (!fbUser.emailVerified) {
      throw new Error('Verify your email address before saving players to Cloud Firestore.');
    }
    const docPath = `users/${userId}/favorites/${playerId}`;
    const ref = doc(db, 'users', userId, 'favorites', playerId);
    try {
      if (exists) {
        await deleteDoc(ref);
      } else {
        await setDoc(ref, {
          userId,
          playerId,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, exists ? OperationType.DELETE : OperationType.CREATE, docPath);
    }
  }

  const updated = exists ? current.filter((id) => id !== playerId) : [playerId, ...current];
  writeJson(`${FAVORITES_PREFIX}${userId}`, updated);
  return { favorites: updated, added: !exists };
}

export async function removeFavorite(userId: string, playerId: string): Promise<string[]> {
  if (!isSafeId(playerId)) {
    throw new Error('Invalid player identifier.');
  }

  const current = await getFavorites(userId);
  const fbUser = auth.currentUser;

  if (fbUser && fbUser.uid === userId && userId !== DEMO_USER.id) {
    if (!fbUser.emailVerified) {
      throw new Error('Verify your email address before updating Cloud Firestore.');
    }
    const docPath = `users/${userId}/favorites/${playerId}`;
    try {
      await deleteDoc(doc(db, 'users', userId, 'favorites', playerId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  }

  const updated = current.filter((id) => id !== playerId);
  writeJson(`${FAVORITES_PREFIX}${userId}`, updated);
  return updated;
}

export async function getNotes(userId: string): Promise<ScoutingNote[]> {
  const fbUser = auth.currentUser;
  if (fbUser && fbUser.uid === userId && userId !== DEMO_USER.id) {
    const colPath = `users/${userId}/notes`;
    try {
      const q = query(
        collection(db, 'users', userId, 'notes'),
        where('userId', '==', userId),
        limit(200)
      );
      const snap = await getDocs(q);
      const mapped = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId ?? userId),
            playerId: String(data.playerId ?? ''),
            content: String(data.content ?? ''),
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
        })
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      writeJson(`${NOTES_PREFIX}${userId}`, mapped);
      return mapped;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
  }

  return readJson<ScoutingNote[]>(`${NOTES_PREFIX}${userId}`, []);
}

export async function createNote(
  userId: string,
  playerId: string,
  content: string
): Promise<ScoutingNote[]> {
  const trimmed = content.trim();
  if (!trimmed) {
    throw new Error('Scouting note cannot be empty.');
  }
  if (trimmed.length < 3) {
    throw new Error('Scouting note must be at least 3 characters.');
  }
  if (trimmed.length > 1000) {
    throw new Error('Scouting note must be 1,000 characters or fewer.');
  }
  if (!isSafeId(playerId)) {
    throw new Error('Invalid player identifier.');
  }

  const now = new Date().toISOString();
  const noteId = `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const newNote: ScoutingNote = {
    id: noteId,
    userId,
    playerId,
    content: trimmed,
    createdAt: now,
    updatedAt: now,
  };

  const fbUser = auth.currentUser;
  if (fbUser && fbUser.uid === userId && userId !== DEMO_USER.id) {
    if (!fbUser.emailVerified) {
      throw new Error('Verify your email address before saving notes to Cloud Firestore.');
    }
    const docPath = `users/${userId}/notes/${noteId}`;
    try {
      await setDoc(doc(db, 'users', userId, 'notes', noteId), {
        id: noteId,
        userId,
        playerId,
        content: trimmed,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, docPath);
    }
  }

  const current = await getNotes(userId);
  const updated = [newNote, ...current.filter((n) => n.id !== noteId)];
  writeJson(`${NOTES_PREFIX}${userId}`, updated);
  return updated;
}

export async function updateNote(
  userId: string,
  noteId: string,
  content: string
): Promise<ScoutingNote[]> {
  const trimmed = content.trim();
  if (!trimmed) {
    throw new Error('Scouting note cannot be empty.');
  }
  if (trimmed.length < 3) {
    throw new Error('Scouting note must be at least 3 characters.');
  }
  if (trimmed.length > 1000) {
    throw new Error('Scouting note must be 1,000 characters or fewer.');
  }
  if (!isSafeId(noteId)) {
    throw new Error('Invalid note identifier.');
  }

  const now = new Date().toISOString();
  const fbUser = auth.currentUser;

  if (fbUser && fbUser.uid === userId && userId !== DEMO_USER.id) {
    if (!fbUser.emailVerified) {
      throw new Error('Verify your email address before updating notes in Cloud Firestore.');
    }
    const docPath = `users/${userId}/notes/${noteId}`;
    try {
      await updateDoc(doc(db, 'users', userId, 'notes', noteId), {
        content: trimmed,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
  }

  const current = await getNotes(userId);
  const updated = current.map((n) =>
    n.id === noteId ? { ...n, content: trimmed, updatedAt: now } : n
  );
  writeJson(`${NOTES_PREFIX}${userId}`, updated);
  return updated;
}

export async function deleteNote(userId: string, noteId: string): Promise<ScoutingNote[]> {
  if (!isSafeId(noteId)) {
    throw new Error('Invalid note identifier.');
  }

  const fbUser = auth.currentUser;
  if (fbUser && fbUser.uid === userId && userId !== DEMO_USER.id) {
    if (!fbUser.emailVerified) {
      throw new Error('Verify your email address before deleting notes in Cloud Firestore.');
    }
    const docPath = `users/${userId}/notes/${noteId}`;
    try {
      await deleteDoc(doc(db, 'users', userId, 'notes', noteId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  }

  const current = await getNotes(userId);
  const updated = current.filter((n) => n.id !== noteId);
  writeJson(`${NOTES_PREFIX}${userId}`, updated);
  return updated;
}
