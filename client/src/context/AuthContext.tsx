import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  getOrCreateGuestIdentity,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase';
import type { AuthUser } from '../types/chess';

interface AuthContextValue {
  user: AuthUser;
  supabaseEnabled: boolean;
  signInWithEmail: (email: string, password: string) => Promise<string | null>;
  signUpWithEmail: (
    email: string,
    password: string,
    username: string,
  ) => Promise<string | null>;
  signInWithOAuth: (provider: 'google' | 'github') => Promise<string | null>;
  signOut: () => Promise<void>;
}

const LOCAL_ACCOUNT_KEY = 'chess_l2_local_account_v1';

function createGuestUser(): AuthUser {
  const guest = getOrCreateGuestIdentity();
  return {
    id: null,
    sessionId: guest.sessionId,
    name: guest.name,
    isGuest: true,
  };
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_ACCOUNT_KEY);
      if (raw) {
        return JSON.parse(raw) as AuthUser;
      }
    } catch {
      // ignore
    }
    return createGuestUser();
  });

  useEffect(() => {
    if (!supabase) return;

    void supabase.auth.getSession().then(({ data }) => {
      const sbUser = data.session?.user;
      if (sbUser) {
        const guest = getOrCreateGuestIdentity();
        setUser({
          id: sbUser.id,
          sessionId: guest.sessionId,
          name:
            (sbUser.user_metadata?.username as string | undefined) ??
            (sbUser.user_metadata?.full_name as string | undefined) ??
            sbUser.email?.split('@')[0] ??
            'Player',
          email: sbUser.email,
          avatarUrl: sbUser.user_metadata?.avatar_url as string | undefined,
          isGuest: false,
        });
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const sbUser = session?.user;
      if (sbUser) {
        const guest = getOrCreateGuestIdentity();
        setUser({
          id: sbUser.id,
          sessionId: guest.sessionId,
          name:
            (sbUser.user_metadata?.username as string | undefined) ??
            (sbUser.user_metadata?.full_name as string | undefined) ??
            sbUser.email?.split('@')[0] ??
            'Player',
          email: sbUser.email,
          avatarUrl: sbUser.user_metadata?.avatar_url as string | undefined,
          isGuest: false,
        });
      } else {
        setUser(createGuestUser());
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<string | null> => {
      if (supabase) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        return error ? error.message : null;
      }
      // Local demo account fallback when Supabase is not configured
      const guest = getOrCreateGuestIdentity();
      const localUser: AuthUser = {
        id: `local-${email.toLowerCase()}`,
        sessionId: guest.sessionId,
        name: email.split('@')[0] || 'Player',
        email,
        isGuest: false,
      };
      localStorage.setItem(LOCAL_ACCOUNT_KEY, JSON.stringify(localUser));
      setUser(localUser);
      return null;
    },
    [],
  );

  const signUpWithEmail = useCallback(
    async (
      email: string,
      password: string,
      username: string,
    ): Promise<string | null> => {
      if (supabase) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { username } },
        });
        return error ? error.message : null;
      }
      const guest = getOrCreateGuestIdentity();
      const localUser: AuthUser = {
        id: `local-${email.toLowerCase()}`,
        sessionId: guest.sessionId,
        name: username || email.split('@')[0] || 'Player',
        email,
        isGuest: false,
      };
      localStorage.setItem(LOCAL_ACCOUNT_KEY, JSON.stringify(localUser));
      setUser(localUser);
      return null;
    },
    [],
  );

  const signInWithOAuth = useCallback(
    async (provider: 'google' | 'github'): Promise<string | null> => {
      if (!supabase) {
        return 'Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY for OAuth, or sign in with Email/Password in local mode.';
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: window.location.origin },
      });
      return error ? error.message : null;
    },
    [],
  );

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(LOCAL_ACCOUNT_KEY);
    setUser(createGuestUser());
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        supabaseEnabled: isSupabaseConfigured(),
        signInWithEmail,
        signUpWithEmail,
        signInWithOAuth,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
