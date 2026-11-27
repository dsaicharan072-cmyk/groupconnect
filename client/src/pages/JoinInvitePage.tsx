// ============================================================
//  client/src/pages/JoinInvitePage.tsx
//  Handles invite links: /join/:code (Prompt 2B)
//  If user is not signed in, signs them in first, then auto-joins
// ============================================================

import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { joinOfficeByCode } from '../services/officeService';
import SignInCard from '../components/SignInCard';
import '../styles/SignInCard.css';

export default function JoinInvitePage() {
  const { code } = useParams<{ code: string }>();
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;

    if (!user) {
      // Save pending invite code so user can join right after sign up / sign in
      if (code) {
        localStorage.setItem('groupconnect_pending_invite', code);
      }
      return;
    }

    if (!code) {
      setError('Invalid invite link: Missing invite code.');
      return;
    }

    let isMounted = true;

    async function autoJoin() {
      setJoining(true);
      setError(null);
      try {
        const office = await joinOfficeByCode(user!.id, code!);
        localStorage.removeItem('groupconnect_pending_invite');
        if (isMounted) {
          navigate(`/office/${office.id}`);
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err?.message || 'Failed to join office with this invite code.');
        }
      } finally {
        if (isMounted) {
          setJoining(false);
        }
      }
    }

    autoJoin();

    return () => {
      isMounted = false;
    };
  }, [user, code, loading, navigate]);

  if (loading) {
    return (
      <div className="signin-page-root">
        <div style={{ color: '#ffffff', fontSize: '1.1rem', fontWeight: 700 }}>
          Loading your session...
        </div>
      </div>
    );
  }

  // If user is not authenticated, show sign in / sign up card first
  if (!user) {
    return (
      <div className="signin-page-root">
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div className="hero-badge" style={{ display: 'inline-block', marginBottom: '8px' }}>
            🔗 Office Invitation
          </div>
          <h2 style={{ color: '#ffffff', margin: 0, fontSize: '1.5rem', fontWeight: 800 }}>
            You've been invited to join an office
          </h2>
          <p style={{ color: '#a4afff', fontSize: '0.9rem', marginTop: '6px' }}>
            Sign in or create a free account to enter this workspace.
          </p>
        </div>
        <SignInCard />
      </div>
    );
  }

  // Joining in progress or error state
  return (
    <div className="signin-page-root">
      <div className="signin-card-wrapper" style={{ textAlign: 'center', padding: '40px 32px' }}>
        {joining && (
          <div>
            <div style={{ fontSize: '2rem', marginBottom: '16px' }}>⏳</div>
            <h2 style={{ color: '#ffffff', margin: '0 0 8px 0', fontSize: '1.4rem' }}>
              Joining Office Workspace...
            </h2>
            <p style={{ color: '#8f9fc2', fontSize: '0.9rem', margin: 0 }}>
              Verifying invite code <code>{code}</code> and granting membership.
            </p>
          </div>
        )}

        {error && (
          <div>
            <div style={{ fontSize: '2rem', marginBottom: '16px' }}>⚠️</div>
            <h2 style={{ color: '#ffffff', margin: '0 0 8px 0', fontSize: '1.4rem' }}>
              Invitation Error
            </h2>
            <p style={{ color: '#ff8c94', fontSize: '0.95rem', marginBottom: '24px' }}>
              {error}
            </p>
            <button
              className="signin-submit-btn"
              onClick={() => navigate('/')}
              style={{ maxWidth: '200px', margin: '0 auto' }}
            >
              Return to Lobby
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
