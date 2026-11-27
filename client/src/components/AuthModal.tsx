import React, { useState } from 'react';
import {
  signInWithEmail,
  signUpWithEmail,
  signOutUser,
  isSupabaseConfigured,
  parseAuthError,
} from '../services/supabase';
import type { Appearance } from '../shared/types';
import type { User } from '@supabase/supabase-js';
import '../styles/AuthModal.css';

interface AuthModalProps {
  user: User | null;
  currentAppearance: Appearance;
  currentNickname: string;
  onUserChange: (user: User | null) => void;
  onClose: () => void;
}

interface DisplayError {
  userMessage: string;
  rawMessage: string;
  status?: number;
  code?: string;
}

export default function AuthModal({
  user,
  currentAppearance,
  currentNickname,
  onUserChange,
  onClose,
}: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorInfo, setErrorInfo] = useState<DisplayError | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const configured = isSupabaseConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorInfo(null);
    setSuccessMsg(null);

    if (!email.trim() || !password) {
      setErrorInfo({
        userMessage: 'Please enter both an email address and a password.',
        rawMessage: 'Validation: Missing email or password',
      });
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const res = await signUpWithEmail(email.trim(), password, currentNickname, currentAppearance);
        if (res.user && res.session) {
          onUserChange(res.user);
          setSuccessMsg('Account created! Your avatar and profile are synced to the cloud.');
          setTimeout(() => onClose(), 1200);
        } else {
          // If session is null, email confirmation was required
          setSuccessMsg('Registration submitted! If confirmation is enabled, please check your inbox to confirm.');
        }
      } else {
        const res = await signInWithEmail(email.trim(), password);
        if (res.user) {
          onUserChange(res.user);
          setSuccessMsg('Welcome back! Cloud profile synced.');
          setTimeout(() => onClose(), 800);
        }
      }
    } catch (err: unknown) {
      const parsed = parseAuthError(err);
      setErrorInfo(parsed);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOutUser();
      onUserChange(null);
      setSuccessMsg('Signed out successfully.');
      setTimeout(() => onClose(), 600);
    } catch (err: unknown) {
      const parsed = parseAuthError(err);
      setErrorInfo(parsed);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-backdrop" onClick={onClose}>
      <div className="auth-card" onClick={(e) => e.stopPropagation()}>
        <button className="auth-close-btn" onClick={onClose} aria-label="Close">
          ✕
        </button>

        <div className="auth-header">
          <div className="auth-logo-badge">⚡ Supabase Auth</div>
          <h2 className="auth-title">
            {user ? 'Account Settings' : mode === 'signin' ? 'Sign In' : 'Create Account'}
          </h2>
          <p className="auth-subtitle">
            {user
              ? 'Your avatar and nickname are saved to your cloud account'
              : 'Save your customized character and nickname across all devices'}
          </p>
        </div>

        {!configured && !user && (
          <div className="auth-alert auth-alert-warning">
            <strong>Supabase Setup Needed:</strong>
            <p>
              Supabase URL is configured, but <code>VITE_SUPABASE_ANON_KEY</code> is missing in{' '}
              <code>client/.env</code>.
            </p>
            <p className="auth-alert-small">
              Find this key in your Supabase Dashboard under <strong>Project Settings → API</strong>.
            </p>
          </div>
        )}

        {errorInfo && (
          <div className="auth-alert auth-alert-error" role="alert">
            <div style={{ fontWeight: 600 }}>{errorInfo.userMessage}</div>
            <div className="auth-error-details">
              <strong>Supabase Details:</strong> [{errorInfo.code || errorInfo.status || 'ERR'}]{' '}
              {errorInfo.rawMessage}
            </div>
          </div>
        )}

        {successMsg && <div className="auth-alert auth-alert-success">{successMsg}</div>}

        {user ? (
          <div className="auth-user-panel">
            <div className="auth-user-info">
              <span className="auth-label">Logged In User:</span>
              <span className="auth-user-email">{user.email}</span>
            </div>
            <div className="auth-user-info">
              <span className="auth-label">Sync Status:</span>
              <span className="auth-badge-synced">☁️ Cloud Sync Active</span>
            </div>
            <button
              id="auth-signout-btn"
              className="auth-btn auth-btn-secondary"
              onClick={handleSignOut}
              disabled={loading}
            >
              {loading ? 'Signing out…' : 'Sign Out'}
            </button>
          </div>
        ) : (
          <>
            <div className="auth-tabs">
              <button
                id="tab-signin"
                className={`auth-tab ${mode === 'signin' ? 'auth-tab-active' : ''}`}
                onClick={() => {
                  setMode('signin');
                  setErrorInfo(null);
                }}
              >
                Sign In
              </button>
              <button
                id="tab-signup"
                className={`auth-tab ${mode === 'signup' ? 'auth-tab-active' : ''}`}
                onClick={() => {
                  setMode('signup');
                  setErrorInfo(null);
                }}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="auth-form">
              <div className="auth-field">
                <label className="auth-label" htmlFor="auth-email">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  className="auth-input"
                  placeholder="alex@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div className="auth-field">
                <label className="auth-label" htmlFor="auth-password">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  className="auth-input"
                  placeholder="••••••••"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <button
                id="auth-submit-btn"
                type="submit"
                className="auth-btn auth-btn-primary"
                disabled={loading || !configured}
              >
                {loading
                  ? 'Please wait…'
                  : mode === 'signin'
                  ? 'Sign In to GroupConnect'
                  : 'Create Account & Save Avatar'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
