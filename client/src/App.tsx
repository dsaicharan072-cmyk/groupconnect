// ============================================================
//  client/src/App.tsx
//  GroupConnect Root Application with React Router & Auth Context
// ============================================================

import React, { useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import LobbyPage from './pages/LobbyPage';
import OfficePage from './pages/OfficePage';
import JoinInvitePage from './pages/JoinInvitePage';
import SignInCard from './components/SignInCard';
import CharacterCreationModal from './components/CharacterCreationModal';
import { DEFAULT_LPC_APPEARANCE } from './game/lpcManifest';
import './App.css';

function DirectOfficeGuard() {
  const { user, setDemoUser } = useAuth();

  useEffect(() => {
    if (!user) {
      const savedName = localStorage.getItem('groupconnect_last_guest_name') || `Guest_${Math.floor(100 + Math.random() * 900)}`;
      const uid = `guest-${Math.random().toString(36).slice(2, 8)}`;
      setDemoUser(savedName, DEFAULT_LPC_APPEARANCE, uid);
    }
  }, [user, setDemoUser]);

  if (!user) {
    return (
      <div className="signin-page-root" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ color: '#ffffff', fontSize: '1.1rem', fontWeight: 700 }}>
          Joining Virtual Office...
        </div>
      </div>
    );
  }

  return <OfficePage />;
}

function MainRouter() {
  const { user, profile, loading, isOnboarding, completeCharacterCreation } = useAuth();

  if (loading) {
    return (
      <div className="signin-page-root" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ color: '#ffffff', fontSize: '1.2rem', fontWeight: 700 }}>
          Loading GroupConnect...
        </div>
      </div>
    );
  }

  return (
    <>
      <Routes>
        {/* / route: Show Lobby if signed in (after character creation), or SignInCard if signed out */}
        <Route
          path="/"
          element={user ? (isOnboarding ? <div className="signin-page-root" style={{ minHeight: '100vh' }} /> : <LobbyPage />) : <SignInCard />}
        />

        {/* /join/:code route: Auto-joins or prompts sign in */}
        <Route path="/join/:code" element={<JoinInvitePage />} />

        {/* /office/:id route: Multiplayer Office World (auto-guest if opened via shared link) */}
        <Route
          path="/office/:id"
          element={<DirectOfficeGuard />}
        />

        {/* Catch-all fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* First-time One-Time Character Creation (Locked after creation) */}
      {user && isOnboarding && (
        <CharacterCreationModal
          initialNickname={profile?.nickname || 'Alex'}
          initialAppearance={profile?.appearance}
          onCreate={async (nickname, appearance, forceLocal) => {
            return await completeCharacterCreation(nickname, appearance, forceLocal);
          }}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <MainRouter />
      </AuthProvider>
    </HashRouter>
  );
}
