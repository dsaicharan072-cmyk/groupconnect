// ============================================================
//  client/src/App.tsx
//  GroupConnect Root Application with React Router & Auth Context
// ============================================================

import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import LobbyPage from './pages/LobbyPage';
import OfficePage from './pages/OfficePage';
import JoinInvitePage from './pages/JoinInvitePage';
import SignInCard from './components/SignInCard';
import CharacterCreationModal from './components/CharacterCreationModal';
import './App.css';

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
        {/* / route: Show Lobby if signed in, or SignInCard if signed out */}
        <Route
          path="/"
          element={user ? <LobbyPage /> : <SignInCard />}
        />

        {/* /join/:code route: Auto-joins or prompts sign in */}
        <Route path="/join/:code" element={<JoinInvitePage />} />

        {/* /office/:id route: Multiplayer Office World */}
        <Route
          path="/office/:id"
          element={user ? <OfficePage /> : <Navigate to="/" replace />}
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
    <BrowserRouter>
      <AuthProvider>
        <MainRouter />
      </AuthProvider>
    </BrowserRouter>
  );
}
