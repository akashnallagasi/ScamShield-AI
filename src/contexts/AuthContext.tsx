import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { clearAllPrivateCaches } from '../lib/queryClient';
import type { UserProfile, UserSettings } from '../types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  settings: UserSettings | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const previousUserIdRef = useRef<string | null>(null);

  const loadUserRecords = async (userId: string) => {
    const [{ data: profileData }, { data: settingsData }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
    ]);

    setProfile(profileData ?? null);
    setSettings(settingsData ?? null);
  };

  const refreshProfile = async () => {
    if (!user?.id) return;
    await loadUserRecords(user.id);
  };

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        const currentSession = data.session ?? null;
        const currentUser = currentSession?.user ?? null;
        previousUserIdRef.current = currentUser?.id ?? null;
        setSession(currentSession);
        setUser(currentUser);

        if (currentUser) {
          await loadUserRecords(currentUser.id);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    init();

    const { data: listener } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (!mounted) return;
      const nextUser = nextSession?.user ?? null;
      const nextUserId = nextUser?.id ?? null;

      // Clear all private caches on logout or account switch
      if (event === 'SIGNED_OUT' || previousUserIdRef.current !== nextUserId) {
        clearAllPrivateCaches();
        setProfile(null);
        setSettings(null);
      }

      previousUserIdRef.current = nextUserId;
      setSession(nextSession);
      setUser(nextUser);

      if (nextUser) {
        await loadUserRecords(nextUser.id);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    clearAllPrivateCaches();
    setProfile(null);
    setSettings(null);
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        settings,
        loading,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
