// ============================================================
//  client/src/components/DiagnosticsModal.tsx
//  Prompt 4 Section C & Prompt 5: F2 Diagnostics Panel
//  Translucent white glass styling & Auth diagnostics
// ============================================================

import React, { useEffect, useState } from 'react';
import { getSocket } from '../services/socket';
import { getLastChatError } from '../services/chatService';
import { livekitService } from '../services/livekitService';
import { getAuthDiagnostics } from '../services/supabase';
import type { NearbyPlayer } from '../shared/types';

interface DiagnosticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  nearby: NearbyPlayer[];
  currentCallOrZone: string | null;
  userId?: string;
}

export default function DiagnosticsModal({
  isOpen,
  onClose,
  nearby,
  currentCallOrZone,
  userId,
}: DiagnosticsModalProps) {
  const [socketConnected, setSocketConnected] = useState(false);
  const [socketId, setSocketId] = useState<string>('');
  const [livekitState, setLivekitState] = useState<string>('disconnected');
  const [lastError, setLastError] = useState<string | null>(null);
  const [authDiag, setAuthDiag] = useState<{
    signedIn: boolean;
    userId?: string;
    email?: string;
    tokenExpiry?: string;
    lastError?: string;
  }>({ signedIn: false });

  useEffect(() => {
    if (!isOpen) return;

    const socket = getSocket();
    setSocketConnected(Boolean(socket && socket.connected));
    setSocketId(socket?.id || 'none');
    setLivekitState(livekitService.connectionState);
    setLastError(getLastChatError());

    getAuthDiagnostics().then(setAuthDiag).catch(() => {});

    const unsub = livekitService.onConnectionStateChange((state) => {
      setLivekitState(state);
    });

    const interval = setInterval(() => {
      setSocketConnected(Boolean(socket && socket.connected));
      setSocketId(socket?.id || 'none');
      setLastError(getLastChatError());
      getAuthDiagnostics().then(setAuthDiag).catch(() => {});
    }, 600);

    return () => {
      unsub();
      clearInterval(interval);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      id="diagnostics-modal"
      style={{
        position: 'fixed',
        top: '74px',
        left: '24px',
        zIndex: 2000,
        backgroundColor: 'rgba(255, 255, 255, 0.92)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        border: '1px solid rgba(255, 255, 255, 0.65)',
        borderRadius: '14px',
        padding: '16px',
        width: '340px',
        color: '#1F2937',
        boxShadow: '0 12px 36px rgba(31, 41, 55, 0.16), 0 2px 8px rgba(31, 41, 55, 0.08)',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        fontSize: '0.78rem',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <span style={{ fontWeight: 700, color: '#4F6BFF', fontSize: '0.85rem' }}>
          🛠️ System Diagnostics (F2)
        </span>
        <button
          onClick={onClose}
          style={{ background: 'none', border: 'none', color: '#5B6475', cursor: 'pointer', fontSize: '0.9rem' }}
          aria-label="Close Diagnostics"
        >
          ✕
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {/* Auth Diagnostics line required by Prompt 5 */}
        <div style={{ padding: '6px 8px', background: 'rgba(79, 107, 255, 0.06)', borderRadius: '8px', border: '1px solid rgba(79, 107, 255, 0.15)' }}>
          <div style={{ fontWeight: 700, color: '#4F6BFF', marginBottom: '4px' }}>🔐 Auth State:</div>
          <div>
            <span style={{ color: '#5B6475' }}>Status: </span>
            <span style={{ color: authDiag.signedIn ? '#16A34A' : '#D97706', fontWeight: 700 }}>
              {authDiag.signedIn ? 'SIGNED IN' : 'ANONYMOUS / DEMO'}
            </span>
          </div>
          {authDiag.userId && (
            <div>
              <span style={{ color: '#5B6475' }}>User ID: </span>
              <span style={{ color: '#1F2937' }}>{authDiag.userId.slice(0, 8)}...</span>
            </div>
          )}
          {authDiag.tokenExpiry && (
            <div>
              <span style={{ color: '#5B6475' }}>Expires: </span>
              <span style={{ color: '#1F2937' }}>{authDiag.tokenExpiry}</span>
            </div>
          )}
          {authDiag.lastError && (
            <div style={{ marginTop: '2px', color: '#DC2626', wordBreak: 'break-all' }}>
              <span style={{ fontWeight: 600 }}>Last Error: </span>
              <span>{authDiag.lastError}</span>
            </div>
          )}
        </div>

        <div>
          <span style={{ color: '#5B6475' }}>Socket Connected: </span>
          <span style={{ color: socketConnected ? '#16A34A' : '#DC2626', fontWeight: 700 }}>
            {socketConnected ? 'YES (connected)' : 'NO (disconnected)'}
          </span>
        </div>

        <div>
          <span style={{ color: '#5B6475' }}>Socket ID: </span>
          <span style={{ color: '#1F2937' }}>{socketId}</span>
        </div>

        <div>
          <span style={{ color: '#5B6475' }}>Current User: </span>
          <span style={{ color: '#1F2937' }}>{userId || authDiag.userId || 'demo-user-123'}</span>
        </div>

        <div>
          <span style={{ color: '#5B6475' }}>Nearby Players: </span>
          <span style={{ color: '#4F6BFF' }}>
            {nearby.length > 0 ? nearby.map((p) => p.id).join(', ') : 'none'}
          </span>
        </div>

        <div>
          <span style={{ color: '#5B6475' }}>Last Chat Error: </span>
          <span style={{ color: lastError ? '#DC2626' : '#5B6475' }}>
            {lastError || 'None'}
          </span>
        </div>

        <div>
          <span style={{ color: '#5B6475' }}>LiveKit State: </span>
          <span
            style={{
              color:
                livekitState === 'connected'
                  ? '#16A34A'
                  : livekitState === 'connecting'
                  ? '#D97706'
                  : '#5B6475',
              fontWeight: 700,
            }}
          >
            {livekitState}
          </span>
        </div>

        <div>
          <span style={{ color: '#5B6475' }}>Active Call / Zone: </span>
          <span style={{ color: currentCallOrZone ? '#4F6BFF' : '#5B6475', fontWeight: 600 }}>
            {currentCallOrZone || 'None'}
          </span>
        </div>

        <div>
          <span style={{ color: '#5B6475' }}>Mic / Cam: </span>
          <span style={{ color: livekitService.micPermission === 'granted' ? '#16A34A' : '#D97706' }}>
            mic: {livekitService.micPermission}
          </span>
          {' | '}
          <span style={{ color: livekitService.camPermission === 'granted' ? '#16A34A' : '#D97706' }}>
            cam: {livekitService.camPermission}
          </span>
        </div>
      </div>
    </div>
  );
}
