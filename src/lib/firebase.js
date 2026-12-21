// Firebase is loaded lazily so the portfolio still works (with the bundled
// content) even before Firebase is set up.
//
// Config comes from .env.local when running locally. On Firebase Hosting it
// falls back to the automatic /__/firebase/init.json, so a deploy works even
// if you forget .env.local.

let firebasePromise = null;

function envConfig() {
  const c = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  };
  return c.apiKey && c.projectId ? c : null;
}

async function hostingConfig() {
  try {
    const res = await fetch('/__/firebase/init.json', { cache: 'no-store' });
    if (!res.ok) return null;
    const type = res.headers.get('content-type') || '';
    if (!type.includes('json')) return null; // dev server returns index.html
    return await res.json();
  } catch {
    return null;
  }
}

export const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL || 'tshidzi02@gmail.com').toLowerCase();

/** Resolves to { app, db } or null when Firebase isn't configured. */
export function getFirebase() {
  if (!firebasePromise) {
    firebasePromise = (async () => {
      const config = envConfig() || (await hostingConfig());
      if (!config) return null;
      const [{ initializeApp }, { getFirestore }] = await Promise.all([
        import('firebase/app'),
        import('firebase/firestore'),
      ]);
      const app = initializeApp(config);
      return { app, db: getFirestore(app) };
    })().catch((err) => {
      console.warn('Firebase not available:', err);
      return null;
    });
  }
  return firebasePromise;
}

export async function getAuthTools() {
  const fb = await getFirebase();
  if (!fb) return null;
  const auth = await import('firebase/auth');
  return { ...auth, auth: auth.getAuth(fb.app) };
}
