// ============================================================
//  GroupConnect — Supabase Client & Auth Service
// ============================================================

import { createClient, type SupabaseClient, type User, type Session } from '@supabase/supabase-js';
import type { Appearance } from '../shared/types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://wufanmqptccwcumhtidl.supabase.co';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

let _client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_ANON_KEY.trim().length > 10);
}

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!_client) {
    _client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return _client;
}

export async function getCurrentUser(): Promise<User | null> {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data: { user }, error } = await sb.auth.getUser();
    if (error) return null;
    return user;
  } catch (err) {
    console.warn('[Supabase] getCurrentUser offline/unreachable:', err);
    return null;
  }
}

export async function getCurrentSession(): Promise<Session | null> {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data: { session }, error } = await sb.auth.getSession();
    if (error) return null;
    return session;
  } catch (err) {
    console.warn('[Supabase] getCurrentSession offline/unreachable:', err);
    return null;
  }
}

let _lastAuthError: {
  userMessage: string;
  rawMessage: string;
  status?: number;
  code?: string;
  timestamp: number;
} | null = null;

export function getLastAuthError() {
  return _lastAuthError;
}

export function parseAuthError(err: unknown): {
  userMessage: string;
  rawMessage: string;
  status?: number;
  code?: string;
} {
  const anyErr = err as any;
  const rawMessage = (anyErr?.message || String(err || 'Unknown error')).trim();
  const status = anyErr?.status;
  const code = anyErr?.code;

  let userMessage = 'Authentication failed. Please check your details and try again.';

  const lower = rawMessage.toLowerCase();
  if (lower.includes('email not confirmed') || code === 'email_not_confirmed') {
    userMessage = 'Email not confirmed. Check your email inbox to confirm, or turn off "Confirm email" in Supabase Auth settings for instant development.';
  } else if (lower.includes('rate limit') || lower.includes('over_email_send_rate_limit') || status === 429) {
    userMessage = 'Supabase email rate limit exceeded. Turn off "Confirm email" in Supabase Auth Settings → Providers → Email to enable instant sign-up without rate limits.';
  } else if (lower.includes('invalid login credentials') || lower.includes('invalid credentials') || lower.includes('wrong password')) {
    userMessage = 'Incorrect email or password. Please double-check your credentials.';
  } else if (lower.includes('could not find the table') || lower.includes('pgrst205')) {
    userMessage = 'Database setup needed: Required tables are missing. Please run supabase/schema.sql in the Supabase SQL Editor.';
  } else if (lower.includes('could not find the function') || lower.includes('pgrst202')) {
    userMessage = 'Database setup needed: Stored procedures are missing. Please run supabase/schema.sql in the Supabase SQL Editor.';
  } else if (lower.includes('fetch failed') || lower.includes('network') || status === 0) {
    userMessage = 'Network connection failed: Unable to reach Supabase API. Check internet connectivity and DNS.';
  } else if (lower.includes('user already registered') || lower.includes('already exists')) {
    userMessage = 'An account with this email already exists. Try signing in instead.';
  } else if (lower.includes('password should be at least')) {
    userMessage = 'Password is too short. Please choose a password with at least 6 characters.';
  }

  _lastAuthError = {
    userMessage,
    rawMessage,
    status,
    code,
    timestamp: Date.now(),
  };

  return { userMessage, rawMessage, status, code };
}

export async function getAuthDiagnostics(): Promise<{
  signedIn: boolean;
  userId?: string;
  email?: string;
  tokenExpiry?: string;
  lastError?: string;
}> {
  const sb = getSupabase();
  if (!sb) {
    const localUid = typeof localStorage !== 'undefined' ? localStorage.getItem('groupconnect_local_session_uid') : null;
    const demoUid = typeof localStorage !== 'undefined' && localStorage.getItem('groupconnect_demo_mode') === 'true'
      ? (localStorage.getItem('groupconnect_demo_uid') || 'demo-user')
      : null;
    if (localUid || demoUid) {
      return {
        signedIn: true,
        userId: localUid || demoUid || undefined,
        email: localUid ? 'Local Account' : 'Guest Demo',
      };
    }
    return {
      signedIn: false,
      lastError: _lastAuthError ? `${_lastAuthError.rawMessage}` : 'Local auth mode active',
    };
  }

  try {
    const { data: { session } } = await sb.auth.getSession();
    if (!session || !session.user) {
      return {
        signedIn: false,
        lastError: _lastAuthError ? `[${_lastAuthError.status || _lastAuthError.code || 'ERR'}] ${_lastAuthError.rawMessage}` : undefined,
      };
    }

    const expiryDate = session.expires_at ? new Date(session.expires_at * 1000).toLocaleTimeString() : undefined;
    return {
      signedIn: true,
      userId: session.user.id,
      email: session.user.email,
      tokenExpiry: expiryDate,
      lastError: _lastAuthError ? `[${_lastAuthError.status || _lastAuthError.code || 'ERR'}] ${_lastAuthError.rawMessage}` : undefined,
    };
  } catch (err: any) {
    return {
      signedIn: false,
      lastError: err?.message || 'Error checking session',
    };
  }
}

export async function signUpWithEmail(
  email: string,
  pass: string,
  nickname?: string,
  appearance?: Appearance
) {
  const sb = getSupabase();
  if (!sb) {
    const err = new Error('Supabase is not configured yet. Please add VITE_SUPABASE_ANON_KEY to client/.env');
    parseAuthError(err);
    throw err;
  }

  const { data, error } = await sb.auth.signUp({
    email,
    password: pass,
    options: {
      data: {
        nickname: nickname || email.split('@')[0],
        appearance: appearance || null,
      },
    },
  });

  if (error) {
    parseAuthError(error);
    throw error;
  }
  return data;
}

export async function signInWithEmail(email: string, pass: string) {
  const sb = getSupabase();
  if (!sb) {
    const err = new Error('Supabase is not configured yet. Please add VITE_SUPABASE_ANON_KEY to client/.env');
    parseAuthError(err);
    throw err;
  }

  const { data, error } = await sb.auth.signInWithPassword({
    email,
    password: pass,
  });

  if (error) {
    parseAuthError(error);
    throw error;
  }
  return data;
}

export async function signOutUser() {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.auth.signOut();
  if (error) {
    parseAuthError(error);
    throw error;
  }
}

