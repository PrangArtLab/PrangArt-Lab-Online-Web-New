import { getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import workspaceOAuthConfig from '../workspace-oauth-config.json';

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const db =
  firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
    : getFirestore(app);
export const auth = getAuth(app);
auth.languageCode = 'id';

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account', hl: 'id' });

// Dedicated Workspace OAuth app instance (Drive, Sheets, Docs, Slides, Calendar, Gmail)
export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/presentations',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
] as const;

const workspaceApp =
  getApps().find((item) => item.name === 'workspace-oauth') ||
  initializeApp(workspaceOAuthConfig, 'workspace-oauth');
export const workspaceAuth = getAuth(workspaceApp);
workspaceAuth.languageCode = 'id';

const workspaceGoogleProvider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  workspaceGoogleProvider.addScope(scope);
}
workspaceGoogleProvider.setCustomParameters({
  prompt: 'consent select_account',
  include_granted_scopes: 'true',
  hl: 'id',
});

// Strictly in-memory token cache (never stored in localStorage or sessionStorage)
let isWorkspaceSigningIn = false;
let cachedWorkspaceAccessToken: string | null = null;
let cachedWorkspaceEmail: string | null = null;

export function initWorkspaceAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthMissing?: () => void
): Unsubscribe {
  return onAuthStateChanged(workspaceAuth, (user) => {
    if (user && cachedWorkspaceAccessToken) {
      cachedWorkspaceEmail = user.email ? user.email.toLowerCase() : cachedWorkspaceEmail;
      onAuthSuccess?.(user, cachedWorkspaceAccessToken);
    } else if (!isWorkspaceSigningIn) {
      cachedWorkspaceAccessToken = null;
      cachedWorkspaceEmail = user?.email ? user.email.toLowerCase() : null;
      onAuthMissing?.();
    }
  });
}

export async function connectWorkspaceGoogle(): Promise<{
  user: User;
  email: string;
  accessToken: string;
}> {
  isWorkspaceSigningIn = true;
  try {
    const result = await signInWithPopup(workspaceAuth, workspaceGoogleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Token akses Google Workspace tidak ditemukan dari hasil login.');
    }
    cachedWorkspaceAccessToken = credential.accessToken;
    const email = (result.user.email || '').toLowerCase();
    cachedWorkspaceEmail = email;
    return {
      user: result.user,
      email,
      accessToken: cachedWorkspaceAccessToken,
    };
  } finally {
    isWorkspaceSigningIn = false;
  }
}

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceAccessToken;
}

export function getWorkspaceAccountEmail(): string | null {
  return cachedWorkspaceEmail || workspaceAuth.currentUser?.email?.toLowerCase() || null;
}

export function invalidateWorkspaceAccessToken(): void {
  cachedWorkspaceAccessToken = null;
}

export async function disconnectWorkspaceGoogle(): Promise<void> {
  cachedWorkspaceAccessToken = null;
  cachedWorkspaceEmail = null;
  await workspaceAuth.signOut().catch(() => {});
}

export function isGoogleAccount(user: User | null | undefined): boolean {
  if (!user || !user.email) return false;
  return user.providerData.some((p) => p.providerId === 'google.com');
}

export function isSupportedAuthAccount(user: User | null | undefined): boolean {
  if (!user || !user.email) return false;
  return user.providerData.some((p) => p.providerId === 'google.com' || p.providerId === 'password');
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  const serialized = JSON.stringify(errInfo);
  console.error('Firestore Error:', serialized);
  throw new Error(serialized);
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration — Firestore client appears offline.');
      return false;
    }
    // Permission-denied or not-found still confirms server reachability
    return true;
  }
}
