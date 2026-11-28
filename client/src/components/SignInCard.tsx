// ============================================================
//  client/src/components/SignInCard.tsx
//  Sign In / Sign Up Card with live avatar previews and auth actions
// ============================================================

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getSupabase, parseAuthError } from '../services/supabase';
import { DEFAULT_LPC_APPEARANCE, LPC_OUTFITS } from '../game/lpcManifest';
import '../styles/SignInCard.css';

interface SignInCardProps {
  onSuccess?: () => void;
}

export default function SignInCard({ onSuccess }: SignInCardProps) {
  const { signIn, signUp, setDemoUser } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<{ userMessage: string; rawMessage: string; status?: number; code?: string } | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Please fill in both email and password.');
      setErrorDetails(null);
      return;
    }

    setLoading(true);
    setError(null);
    setErrorDetails(null);
    setInfo(null);

    try {
      if (tab === 'signin') {
        await signIn(email.trim(), password);
      } else {
        await signUp(email.trim(), password);
      }
      if (onSuccess) onSuccess();
    } catch (err: any) {
      console.error('[SignInCard] caught error:', err);
      const parsed = parseAuthError(err);
      console.error('[SignInCard] parsed error:', parsed);
      setError(parsed.userMessage);
      setErrorDetails(parsed);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setError('Please enter your email above to receive a password reset link.');
      return;
    }
    const sb = getSupabase();
    if (!sb) {
      setInfo('Local account mode is active — use your registered password or Sign Up with a new email.');
      return;
    }

    try {
      const { error: resetErr } = await sb.auth.resetPasswordForEmail(email.trim());
      if (resetErr) throw resetErr;
      setInfo('Password reset link has been sent to your email.');
    } catch (err: any) {
      setError(err?.message || 'Failed to send reset email.');
    }
  };

  const [guestName, setGuestName] = useState(() => {
    return localStorage.getItem('groupconnect_last_guest_name') || 'Alex';
  });

  const handleDemoLogin = (overrideName?: string, directToOffice: boolean = false) => {
    const finalName = (overrideName || guestName || email.split('@')[0] || 'Alex').trim();
    localStorage.setItem('groupconnect_last_guest_name', finalName);
    const guestUid = `guest-${Math.random().toString(36).slice(2, 8)}`;
    setDemoUser(finalName, DEFAULT_LPC_APPEARANCE, guestUid);
    if (directToOffice) {
      navigate('/office/universal-demo-office');
    } else if (onSuccess) {
      onSuccess();
    }
  };

  return (
    <div className="signin-page-root">
      <div className="signin-layout-container">
        {/* Left Hero Column */}
        <div className="signin-hero-col">
          <div className="signin-hero-brand">
            <div className="hero-badge">🏢 Gather-Style Virtual Office</div>
            <h1 className="hero-title">GroupConnect</h1>
            <p className="hero-description">
              Walk into customized virtual offices, chat with nearby colleagues, and collaborate in real-time.
            </p>
          </div>

          <div className="signin-hero-animation">
            <div className="hero-avatar-bubble">
              <img src={LPC_OUTFITS[0]?.thumbUrl} alt="Alex" />
              <span className="nameplate-pill">Alex</span>
            </div>
            <div className="hero-avatar-bubble">
              <img src={LPC_OUTFITS[1]?.thumbUrl} alt="Taylor" />
              <span className="nameplate-pill">Taylor</span>
            </div>
            <div className="hero-avatar-bubble">
              <img src={LPC_OUTFITS[2]?.thumbUrl} alt="Morgan" />
              <span className="nameplate-pill">Morgan</span>
            </div>
          </div>

          <div className="hero-footer-credit">
            Art: Universal LPC Layers (CC-BY/OGA-BY/CC0) & Kenney (CC0)
          </div>
        </div>

        {/* Right Form Column */}
        <div className="signin-form-col">
          <div className="signin-tabs">
            <button
              id="tab-signin-btn"
              type="button"
              className={`signin-tab-btn ${tab === 'signin' ? 'active' : ''}`}
              onClick={() => { setTab('signin'); setError(null); setInfo(null); }}
            >
              Sign In
            </button>
            <button
              id="tab-signup-btn"
              type="button"
              className={`signin-tab-btn ${tab === 'signup' ? 'active' : ''}`}
              onClick={() => { setTab('signup'); setError(null); setInfo(null); }}
            >
              Sign Up
            </button>
          </div>

          {error && (
            <div className="form-alert form-alert-error" id="auth-error-banner">
              <div className="auth-error-title">⚠️ {error}</div>
              {errorDetails && (
                <div className="auth-error-details" id="auth-error-details">
                  {errorDetails.status ? `[HTTP ${errorDetails.status}] ` : ''}
                  {errorDetails.code ? `(${errorDetails.code}) ` : ''}
                  {errorDetails.rawMessage}
                </div>
              )}
              <button
                type="button"
                className="form-demo-btn"
                style={{ marginTop: '0.6rem', background: '#3b82f6', border: 'none' }}
                onClick={() => handleDemoLogin(email ? email.split('@')[0] : 'Alex')}
              >
                ⚡ Continue in Local / Offline Mode instead
              </button>
            </div>
          )}
          {info && <div className="form-alert form-alert-info">{info}</div>}

          <form onSubmit={handleSubmit} className="signin-form">
            <div className="form-field">
              <label htmlFor="signin-email" className="form-label">Email Address</label>
              <input
                id="signin-email"
                type="email"
                className="form-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="colleague@example.com"
                required
                autoComplete="email"
              />
            </div>

            <div className="form-field">
              <label htmlFor="signin-password" className="form-label">Password</label>
              <input
                id="signin-password"
                type="password"
                className="form-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
              />
            </div>

            {tab === 'signin' && (
              <button
                type="button"
                className="form-forgot-link"
                onClick={handleForgotPassword}
              >
                Forgot your password?
              </button>
            )}

            <button
              id="auth-submit-btn"
              type="submit"
              className="form-submit-btn"
              disabled={loading}
            >
              {loading
                ? (tab === 'signin' ? 'Signing in...' : 'Creating account...')
                : (tab === 'signin' ? 'Enter Virtual Office →' : 'Sign Up & Get Started →')}
            </button>

            <div style={{ marginTop: '1.25rem', borderTop: '1px solid rgba(255, 255, 255, 0.1)', paddingTop: '1rem' }}>
              <label htmlFor="guest-nickname-input" className="form-label" style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
                Instant Guest Demo (Shared Universal World)
              </label>
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                <input
                  id="guest-nickname-input"
                  type="text"
                  className="form-input"
                  style={{ padding: '0.5rem 0.75rem', fontSize: '0.9rem', flex: '1 1 140px' }}
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Your Nickname (e.g. Alex)"
                  maxLength={16}
                />
                <button
                  id="demo-direct-office-btn"
                  type="button"
                  className="form-demo-btn"
                  style={{ marginTop: 0, whiteSpace: 'nowrap', background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', color: '#fff', border: 'none' }}
                  onClick={() => handleDemoLogin(guestName, true)}
                >
                  🚀 Enter Demo Office
                </button>
                <button
                  id="demo-login-btn"
                  type="button"
                  className="form-demo-btn"
                  style={{ marginTop: 0, whiteSpace: 'nowrap' }}
                  onClick={() => handleDemoLogin(guestName, false)}
                >
                  🏰 Lobby
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
