import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { type Session } from '@supabase/supabase-js';
import { toast } from 'sonner';
import { supabase } from '../lib/supabase';
import { clearUserData, loadUserData } from '@/lib/user-data';
import type { User } from '@/types/user';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  /** Whether the signed-in user's data has been loaded from Supabase. */
  dataReady: boolean;
  /** Signs in with Google and comes back to `redirectPath` (default: the app's start page). */
  signInWithGoogle: (redirectPath?: string) => Promise<void>;
  signInWithEmail: (email: string) => Promise<{ error: Error | null }>;
  signInWithPassword: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  /** Starts an e-mail change; Supabase sends a confirmation link before it takes effect. */
  updateEmail: (email: string) => Promise<{ error: Error | null }>;
  /** Sets or changes the password, which also lets Google users sign in with e-mail and password. */
  updatePassword: (password: string) => Promise<{ error: Error | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Obtém a sessão atual
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    // 2. Escuta mudanças no estado de auth (login, logout, refresh token)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Load the user's data when they sign in; clear it when they sign out.
  const userId = user?.id ?? null;
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  useEffect(() => {
    if (!userId) {
      clearUserData();
      return;
    }
    let cancelled = false;
    loadUserData(userId)
      .catch((error) => {
        console.error('Loading data from Supabase failed', error);
        toast.error('Não foi possível carregar seus dados. Recarregue a página para tentar de novo.');
      })
      .finally(() => {
        if (!cancelled) setLoadedUserId(userId);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);
  const dataReady = userId !== null && loadedUserId === userId;

  // Login com Google
  const signInWithGoogle = async (redirectPath = '') => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + redirectPath, // Redireciona de volta para localhost / seu domínio
      },
    });
  };

  // Login com E-mail (Magic Link ou Senha)
  const signInWithEmail = async (email: string) => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.origin,
      },
    });
    return { error };
  };

  const signInWithPassword = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  }

  // Logout
  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const updateEmail = async (email: string) => {
    const { error } = await supabase.auth.updateUser(
      { email },
      { emailRedirectTo: `${window.location.origin}/perfil` },
    );
    return { error };
  };

  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    return { error };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        dataReady,
        signInWithGoogle,
        signInWithEmail,
        signInWithPassword,
        signOut,
        updateEmail,
        updatePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
};