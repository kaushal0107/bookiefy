import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { User } from "firebase/auth";
import { firebaseAuth, firebaseConfigured } from "../lib/firebase";
import { setTokenProvider } from "../lib/api";

interface Session {
  uid: string;
  email: string;
  displayName: string;
}

interface AuthValue {
  user: Session | null;
  loading: boolean;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  google: () => Promise<void>;
  signOut: () => Promise<void>;
  useDemoAccount: (which: "asha" | "rahul") => void;
}

const AuthContext = createContext<AuthValue | null>(null);
const DEMO_KEY = "bookiefy.demo-session";

const demoAccounts = {
  asha: { uid: "seed-asha", email: "asha@example.com", displayName: "Asha Menon" },
  rahul: { uid: "seed-rahul", email: "rahul@example.com", displayName: "Rahul Iyer" },
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem(DEMO_KEY);
    if (stored) {
      setUser(JSON.parse(stored) as Session);
      setLoading(false);
      return;
    }
    if (!firebaseConfigured) {
      setLoading(false);
      return;
    }
    return firebaseAuth.onChange((next) => {
      setFirebaseUser(next);
      setUser(
        next && next.email
          ? {
              uid: next.uid,
              email: next.email,
              displayName: next.displayName ?? next.email.split("@")[0],
            }
          : null,
      );
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    setTokenProvider(async () => {
      const demo = localStorage.getItem(DEMO_KEY);
      if (demo) {
        const session = JSON.parse(demo) as Session;
        return `dev:${session.uid}:${session.email}`;
      }
      return firebaseUser ? firebaseUser.getIdToken() : null;
    });
  }, [firebaseUser]);

  const useDemoAccount = useCallback((which: "asha" | "rahul") => {
    const session = demoAccounts[which];
    localStorage.setItem(DEMO_KEY, JSON.stringify(session));
    setUser(session);
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      loading,
      configured: firebaseConfigured,
      signIn: async (email, password) => {
        await firebaseAuth.signIn(email, password);
      },
      signUp: async (email, password, name) => {
        await firebaseAuth.signUp(email, password, name);
      },
      google: async () => {
        await firebaseAuth.google();
      },
      signOut: async () => {
        localStorage.removeItem(DEMO_KEY);
        await firebaseAuth.signOut();
        setUser(null);
      },
      useDemoAccount,
    }),
    [user, loading, useDemoAccount],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
