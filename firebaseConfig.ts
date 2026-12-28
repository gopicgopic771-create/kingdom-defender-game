import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import { Database, getDatabase } from 'firebase/database';

export interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  databaseURL: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export function getFirebaseEnvConfig(): FirebaseEnvConfig {
  return {
    apiKey: String(import.meta.env.VITE_FIREBASE_API_KEY ?? '').trim(),
    authDomain: String(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim(),
    databaseURL: String(import.meta.env.VITE_FIREBASE_DATABASE_URL ?? '').trim(),
    projectId: String(import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '').trim(),
    storageBucket: String(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '').trim(),
    messagingSenderId: String(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '').trim(),
    appId: String(import.meta.env.VITE_FIREBASE_APP_ID ?? '').trim(),
  };
}

export function isFirebaseConfigured(): boolean {
  const cfg = getFirebaseEnvConfig();
  return Boolean(
    cfg.apiKey &&
      cfg.databaseURL &&
      cfg.projectId &&
      cfg.appId &&
      cfg.databaseURL.startsWith('https://'),
  );
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Database | null = null;

export function getFirebaseServices(): { app: FirebaseApp; auth: Auth; db: Database } {
  if (!isFirebaseConfigured()) {
    throw new Error(
      'Firebase is not configured. Add VITE_FIREBASE_* keys to your .env file to enable online multiplayer.',
    );
  }
  const cfg = getFirebaseEnvConfig();
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApps()[0] : initializeApp(cfg);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }
  if (!cachedDb) {
    cachedDb = getDatabase(cachedApp, cfg.databaseURL);
  }
  return { app: cachedApp, auth: cachedAuth, db: cachedDb };
}
