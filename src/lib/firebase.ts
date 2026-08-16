import { initializeApp, type FirebaseApp } from "firebase/app";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from "firebase/auth";
import { getStorage, ref, uploadBytes, getDownloadURL, type FirebaseStorage } from "firebase/storage";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseConfigured = Boolean(config.apiKey && config.projectId);

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let storageInstance: FirebaseStorage | null = null;

if (firebaseConfigured) {
  app = initializeApp(config);
  authInstance = getAuth(app);
  storageInstance = getStorage(app);
}

export function auth(): Auth {
  if (!authInstance) throw new Error("Firebase is not configured.");
  return authInstance;
}

export const firebaseAuth = {
  onChange(callback: (user: User | null) => void) {
    if (!authInstance) {
      callback(null);
      return () => {};
    }
    return onAuthStateChanged(authInstance, callback);
  },
  async signIn(email: string, password: string) {
    return signInWithEmailAndPassword(auth(), email, password);
  },
  async signUp(email: string, password: string, displayName: string) {
    const credential = await createUserWithEmailAndPassword(auth(), email, password);
    if (displayName) await updateProfile(credential.user, { displayName });
    return credential;
  },
  async google() {
    return signInWithPopup(auth(), new GoogleAuthProvider());
  },
  async signOut() {
    if (authInstance) await signOut(authInstance);
  },
};

export async function uploadCover(uid: string, file: File): Promise<string> {
  if (!storageInstance) throw new Error("File storage is not configured.");
  const path = `covers/${uid}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
  const target = ref(storageInstance, path);
  await uploadBytes(target, file);
  return getDownloadURL(target);
}
