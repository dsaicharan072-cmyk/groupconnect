// ============================================================
//  client/src/components/IncomingCallModal.tsx
//  Incoming 1-to-1 video call popup with 30s timeout
// ============================================================

import React, { useState, useEffect } from 'react';
import type { CallIncomingPayload } from '../shared/types';

interface IncomingCallModalProps {
  incoming: CallIncomingPayload;
  onAccept: (callId: string) => void;
  onDecline: (callId: string) => void;
}

export default function IncomingCallModal({ incoming, onAccept, onDecline }: IncomingCallModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(30);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(timer);
          onDecline(incoming.callId);
          return 0;
        }
        return s - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [incoming.callId, onDecline]);

  return (
    <div
      style={{
        position: 'fixed',
        top: '24px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 1000,
        backgroundColor: 'rgba(255, 255, 255, 0.92)',
        backdropFilter: 'blur(16px)',
        border: '1px solid rgba(255, 255, 255, 0.65)',
        borderRadius: '16px',
        padding: '16px 20px',
        boxShadow: '0 16px 40px rgba(31, 41, 55, 0.16)',
        color: '#1F2937',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        width: '320px',
        fontFamily: 'var(--font-main, "Nunito", system-ui, sans-serif)',
        animation: 'slideDownCall 0.3s ease-out',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '50%',
            backgroundColor: 'rgba(79, 107, 255, 0.15)',
            border: '2px solid #4F6BFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.2rem',
          }}
        >
          📹
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#1F2937' }}>
            {incoming.from.nickname}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#5B6475' }}>
            Incoming Video Call ({secondsLeft}s)
          </div>
        </div>
      </div>

      {/* 30-Second Progress Bar */}
      <div
        style={{
          width: '100%',
          height: '4px',
          backgroundColor: 'rgba(0, 0, 0, 0.08)',
          borderRadius: '2px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            backgroundColor: '#4F6BFF',
            width: `${(secondsLeft / 30) * 100}%`,
            transition: 'width 1s linear',
          }}
        />
      </div>

      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          onClick={() => onDecline(incoming.callId)}
          style={{
            flex: 1,
            padding: '8px 12px',
            borderRadius: '8px',
            border: '1px solid rgba(220, 38, 38, 0.25)',
            backgroundColor: 'rgba(220, 38, 38, 0.08)',
            color: '#DC2626',
            fontWeight: 700,
            fontSize: '0.85rem',
            cursor: 'pointer',
          }}
        >
          Decline
        </button>
        <button
          onClick={() => onAccept(incoming.callId)}
          style={{
            flex: 1,
            padding: '8px 12px',
            borderRadius: '8px',
            border: 'none',
            backgroundColor: '#16A34A',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '0.85rem',
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(22, 163, 74, 0.35)',
          }}
        >
          Accept
        </button>
      </div>
    </div>
  );
}
