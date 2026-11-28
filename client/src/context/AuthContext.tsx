// ============================================================
//  client/src/context/AuthContext.tsx
//  Authentication & Profile Context using Supabase Auth
// ============================================================

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import {
  getSupabase,
  isSupabaseConfigured,
  signInWithEmail,
  signUpWithEmail,
  signOutUser,
  getCurrentSession,
} from '../services/supabase';
import {
  fetchUserProfile,
  saveUserProfile,
  createCharacterProfile,
  updateOutfitProfile,
  type UserProfile,
} from '../services/profile';
import { DEFAULT_LPC_APPEARANCE } from '../game/lpcManifest';
import type { Appearance } from '../shared/types';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  token: string | null;
  profile: UserProfile | null;
  loading: boolean;
  isOnboarding: boolean;
  signIn: (email: string, pass: string) => Promise<void>;
  signUp: (email: string, pass: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (nickname: string, appearance: Appearance) => Promise<boolean>;
  completeCharacterCreation: (nickname: string, appearance: Appearance, forceLocal?: boolean) => Promise<{ ok: boolean; error?: string; isMissingTable?: boolean }>;
  updateOutfit: (outfit: { outfit: string; shoes?: string; accessory?: string }) => Promise<Appearance | null>;
  setDemoUser: (nickname: string, appearance?: Appearance, customUserId?: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEMO_USER_ID = 'demo-user-123';
const ONBOARDING_KEY = 'groupconnect_onboarded_';
const LOCAL_ACCOUNTS_KEY = 'groupconnect_local_accounts_v1';
const LOCAL_SESSION_KEY = 'groupconnect_local_session_uid';

interface LocalAccountRecord {
  id: string;
  email: string;
  password: string;
  nickname: string;
  appearance: Appearance;
}

function getLocalAccounts(): LocalAccountRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalAccounts(accounts: LocalAccountRecord[]): void {
  localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isOnboarding, setIsOnboarding] = useState<boolean>(false);

  const loadProfileForUser = useCallback(async (u: User, sessionToken: string) => {
    let p = await fetchUserProfile(u.id);
    const onboarded = localStorage.getItem(`${ONBOARDING_KEY}${u.id}`) === 'true';
    const localNick = localStorage.getItem(`groupconnect_local_nick_${u.id}`);
    const localAppRaw = localStorage.getItem(`groupconnect_local_appearance_${u.id}`);
    let localApp = DEFAULT_LPC_APPEARANCE;
    if (localAppRaw) {
      try {
        localApp = JSON.parse(localAppRaw);
      } catch {}
    }

    if (!p) {
      // First-time fallback profile
      p = {
        id: u.id,
        nickname: localNick || u.user_metadata?.nickname || u.email?.split('@')[0] || 'Alex',
        appearance: localAppRaw ? localApp : (u.user_metadata?.appearance || DEFAULT_LPC_APPEARANCE),
        character_created: onboarded,
      };
      if (!onboarded) {
        setIsOnboarding(true);
      }
    } else if (!p.character_created && !onboarded) {
      setIsOnboarding(true);
    }

    setProfile(p);
    setToken(sessionToken);
    localStorage.setItem('groupconnect_auth_token', sessionToken);
  }, []);

  // Initialize session on mount
  useEffect(() => {
    let mounted = true;

    async function initAuth() {
      // 1. Check demo mode first
      if (localStorage.getItem('groupconnect_demo_mode') === 'true') {
        const uid = sessionStorage.getItem('groupconnect_session_uid') || localStorage.getItem('groupconnect_demo_uid') || DEMO_USER_ID;
        const mockToken = localStorage.getItem(`groupconnect_auth_token_${uid}`) || localStorage.getItem('groupconnect_auth_token') || `guest-token-${uid}`;
        const savedNick = localStorage.getItem(`groupconnect_demo_nick_${uid}`) || localStorage.getItem('groupconnect_demo_nick') || 'Alex';
        const savedAppRaw = localStorage.getItem(`groupconnect_demo_appearance_${uid}`) || localStorage.getItem('groupconnect_demo_appearance');
        const savedApp = savedAppRaw ? JSON.parse(savedAppRaw) : DEFAULT_LPC_APPEARANCE;
        const isCreated = localStorage.getItem(`${ONBOARDING_KEY}${uid}`) === 'true';

        const mockUser: User = {
          id: uid,
          app_metadata: {},
          user_metadata: { nickname: savedNick },
          aud: 'authenticated',
          created_at: new Date().toISOString(),
        } as User;

        if (mounted) {
          setUser(mockUser);
          setToken(mockToken);
          setProfile({
            id: uid,
            nickname: savedNick,
            appearance: savedApp,
            character_created: isCreated,
          });
          setIsOnboarding(!isCreated);
          setLoading(false);
        }
        return;
      }

      // 2. Check local account session
      const localUid = localStorage.getItem(LOCAL_SESSION_KEY);
      if (localUid) {
        const account = getLocalAccounts().find((a) => a.id === localUid);
        if (account) {
          const onboarded = localStorage.getItem(`${ONBOARDING_KEY}${account.id}`) === 'true';
          const savedNick = localStorage.getItem(`groupconnect_local_nick_${account.id}`) || account.nickname;
          const savedAppRaw = localStorage.getItem(`groupconnect_local_appearance_${account.id}`);
          let savedApp = account.appearance || DEFAULT_LPC_APPEARANCE;
          if (savedAppRaw) {
            try { savedApp = JSON.parse(savedAppRaw); } catch {}
          }
          const localToken = `local-token-${account.id}`;
          const localUser: User = {
            id: account.id,
            email: account.email,
            app_metadata: {},
            user_metadata: { nickname: savedNick },
            aud: 'authenticated',
            created_at: new Date().toISOString(),
          } as User;

          if (mounted) {
            setUser(localUser);
            setToken(localToken);
            localStorage.setItem('groupconnect_auth_token', localToken);
            setProfile({
              id: account.id,
              nickname: savedNick,
              appearance: savedApp,
              character_created: onboarded,
            });
            setIsOnboarding(!onboarded);
            setLoading(false);
          }
          return;
        }
      }

      const sb = getSupabase();
      if (!sb) {
        if (mounted) setLoading(false);
        return;
      }

      try {
        const initialSession = await getCurrentSession();
        if (initialSession && mounted) {
          setSession(initialSession);
          setUser(initialSession.user);
          await loadProfileForUser(initialSession.user, initialSession.access_token);
        }
      } catch (err) {
        console.warn('[AuthContext] Session init error:', err);
      } finally {
        if (mounted) setLoading(false);
      }

      // Listen to auth state changes
      const { data: { subscription } } = sb.auth.onAuthStateChange(async (_event, newSession) => {
        if (!mounted) return;
        setSession(newSession);
        setUser(newSession?.user || null);

        if (newSession?.user && newSession.access_token) {
          await loadProfileForUser(newSession.user, newSession.access_token);
        } else {
          setProfile(null);
          setToken(null);
          localStorage.removeItem('groupconnect_auth_token');
        }
        setLoading(false);
      });

      return () => {
        subscription.unsubscribe();
      };
    }

    initAuth();
    return () => {
      mounted = false;
    };
  }, [loadProfileForUser]);

  const signIn = async (email: string, pass: string) => {
    if (isSupabaseConfigured()) {
      const data = await signInWithEmail(email, pass);
      if (data.session) {
        setSession(data.session);
        setUser(data.user);
        await loadProfileForUser(data.user, data.session.access_token);
      }
      return;
    }

    const normalized = email.trim().toLowerCase();
    const account = getLocalAccounts().find(
      (a) => a.email.toLowerCase() === normalized && a.password === pass
    );
    if (!account) {
      throw new Error('Invalid login credentials');
    }

    localStorage.removeItem('groupconnect_demo_mode');
    localStorage.setItem(LOCAL_SESSION_KEY, account.id);
    const localToken = `local-token-${account.id}`;
    localStorage.setItem('groupconnect_auth_token', localToken);

    const onboarded = localStorage.getItem(`${ONBOARDING_KEY}${account.id}`) === 'true';
    const savedNick = localStorage.getItem(`groupconnect_local_nick_${account.id}`) || account.nickname;
    const savedAppRaw = localStorage.getItem(`groupconnect_local_appearance_${account.id}`);
    let savedApp = account.appearance || DEFAULT_LPC_APPEARANCE;
    if (savedAppRaw) {
      try { savedApp = JSON.parse(savedAppRaw); } catch {}
    }

    const localUser: User = {
      id: account.id,
      email: account.email,
      app_metadata: {},
      user_metadata: { nickname: savedNick },
      aud: 'authenticated',
      created_at: new Date().toISOString(),
    } as User;

    setUser(localUser);
    setToken(localToken);
    setProfile({
      id: account.id,
      nickname: savedNick,
      appearance: savedApp,
      character_created: onboarded,
    });
    setIsOnboarding(!onboarded);
  };

  const signUp = async (email: string, pass: string) => {
    if (isSupabaseConfigured()) {
      const data = await signUpWithEmail(email, pass);
      if (data.session && data.user) {
        setSession(data.session);
        setUser(data.user);
        setIsOnboarding(true);
        await loadProfileForUser(data.user, data.session.access_token);
      } else if (data.user) {
        setUser(data.user);
        setIsOnboarding(true);
      }
      return;
    }

    const normalized = email.trim().toLowerCase();
    if (pass.length < 6) {
      throw new Error('Password should be at least 6 characters');
    }

    const accounts = getLocalAccounts();
    if (accounts.some((a) => a.email.toLowerCase() === normalized)) {
      throw new Error('User already registered');
    }

    const uid = `local-${Math.random().toString(36).slice(2, 10)}`;
    const defaultNick = email.split('@')[0].slice(0, 16) || 'Alex';
    const newAccount: LocalAccountRecord = {
      id: uid,
      email: normalized,
      password: pass,
      nickname: defaultNick,
      appearance: DEFAULT_LPC_APPEARANCE,
    };
    accounts.push(newAccount);
    saveLocalAccounts(accounts);

    localStorage.removeItem('groupconnect_demo_mode');
    localStorage.setItem(LOCAL_SESSION_KEY, uid);
    const localToken = `local-token-${uid}`;
    localStorage.setItem('groupconnect_auth_token', localToken);

    const localUser: User = {
      id: uid,
      email: normalized,
      app_metadata: {},
      user_metadata: { nickname: defaultNick },
      aud: 'authenticated',
      created_at: new Date().toISOString(),
    } as User;

    setUser(localUser);
    setToken(localToken);
    setProfile({
      id: uid,
      nickname: defaultNick,
      appearance: DEFAULT_LPC_APPEARANCE,
      character_created: false,
    });
    setIsOnboarding(true);
  };

  const signOut = async () => {
    setLoading(true);
    try {
      await signOutUser();
      localStorage.removeItem('groupconnect_demo_mode');
      localStorage.removeItem('groupconnect_demo_nick');
      localStorage.removeItem('groupconnect_demo_appearance');
      localStorage.removeItem(LOCAL_SESSION_KEY);
      setUser(null);
      setSession(null);
      setToken(null);
      setProfile(null);
      localStorage.removeItem('groupconnect_auth_token');
    } finally {
      setLoading(false);
    }
  };

  const updateProfile = async (nickname: string, appearance: Appearance): Promise<boolean> => {
    if (!user) return false;
    if (!isSupabaseConfigured() || user.id.startsWith('local-')) {
      localStorage.setItem(`groupconnect_local_nick_${user.id}`, nickname);
      localStorage.setItem(`groupconnect_local_appearance_${user.id}`, JSON.stringify(appearance));
      setProfile((prev) => (prev ? { ...prev, nickname, appearance } : null));
      return true;
    }
    const ok = await saveUserProfile(user.id, nickname, appearance);
    if (ok) {
      setProfile((prev) => (prev ? { ...prev, nickname, appearance } : null));
    }
    return ok;
  };

  const completeCharacterCreation = async (
    nickname: string,
    appearance: Appearance,
    forceLocal: boolean = false
  ): Promise<{ ok: boolean; error?: string; isMissingTable?: boolean }> => {
    if (!user) return { ok: false, error: 'No active user session found' };

    const saveLocally = () => {
      localStorage.setItem(`${ONBOARDING_KEY}${user.id}`, 'true');
      localStorage.setItem(`groupconnect_local_nick_${user.id}`, nickname);
      localStorage.setItem(`groupconnect_local_appearance_${user.id}`, JSON.stringify(appearance));
      setProfile((prev) => ({
        id: user.id,
        nickname,
        appearance,
        character_created: true,
        ...(prev || {}),
      }));
      setIsOnboarding(false);
    };

    if (
      forceLocal ||
      !isSupabaseConfigured() ||
      user.id.startsWith('local-') ||
      localStorage.getItem('groupconnect_demo_mode') === 'true'
    ) {
      saveLocally();
      return { ok: true };
    }

    const res = await createCharacterProfile(user.id, nickname, appearance);
    if (res.ok) {
      saveLocally();
    }
    return res;
  };

  const updateOutfit = async (outfit: { outfit: string; shoes?: string; accessory?: string }): Promise<Appearance | null> => {
    if (localStorage.getItem('groupconnect_demo_mode') === 'true' && profile) {
      const localUpdated: Appearance = {
        ...profile.appearance,
        outfit: outfit.outfit,
      };
      localStorage.setItem('groupconnect_demo_appearance', JSON.stringify(localUpdated));
      setProfile({ ...profile, appearance: localUpdated });
      return localUpdated;
    }

    const updated = await updateOutfitProfile(outfit);
    if (updated && profile) {
      setProfile({ ...profile, appearance: updated });
      return updated;
    }
    if (profile) {
      const localUpdated: Appearance = {
        ...profile.appearance,
        outfit: outfit.outfit,
      };
      setProfile({ ...profile, appearance: localUpdated });
      return localUpdated;
    }
    return null;
  };

  const setDemoUser = (nickname: string, appearance?: Appearance, customUserId?: string) => {
    const chosenApp = appearance || DEFAULT_LPC_APPEARANCE;
    const uid = customUserId || sessionStorage.getItem('groupconnect_session_uid') || `guest-${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem('groupconnect_session_uid', uid);

    const token = `guest-token-${uid}`;
    const demoUser = {
      id: uid,
      aud: 'authenticated',
      created_at: new Date().toISOString(),
      app_metadata: {},
      user_metadata: { nickname },
    } as User;

    localStorage.setItem('groupconnect_demo_mode', 'true');
    localStorage.setItem('groupconnect_demo_uid', uid);
    localStorage.setItem(`groupconnect_auth_token_${uid}`, token);
    localStorage.setItem('groupconnect_auth_token', token);
    localStorage.setItem(`groupconnect_demo_nick_${uid}`, nickname);
    localStorage.setItem('groupconnect_demo_nick', nickname);
    localStorage.setItem(`groupconnect_demo_appearance_${uid}`, JSON.stringify(chosenApp));
    localStorage.setItem('groupconnect_demo_appearance', JSON.stringify(chosenApp));
    localStorage.setItem(`${ONBOARDING_KEY}${uid}`, 'true');

    setUser(demoUser);
    setToken(token);
    setProfile({
      id: uid,
      nickname,
      appearance: chosenApp,
      character_created: true,
    });
    setIsOnboarding(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        token,
        profile,
        loading,
        isOnboarding,
        signIn,
        signUp,
        signOut,
        updateProfile,
        completeCharacterCreation,
        updateOutfit,
        setDemoUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
