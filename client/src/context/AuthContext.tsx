import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../lib/firebase';
import { api } from '../lib/api';
import { connectSocket, disconnectSocket } from '../lib/socket';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  logout: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const token = await firebaseUser.getIdToken();
          connectSocket(token);
          await api.syncUser(firebaseUser.displayName ?? undefined);
        } catch (err) {
          console.error('Failed to sync user or connect socket:', err);
        }
      } else {
        disconnectSocket();
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  async function logout() {
    disconnectSocket();
    if (auth) {
      await signOut(auth);
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
