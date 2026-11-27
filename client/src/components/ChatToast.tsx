// ============================================================
//  client/src/components/ChatToast.tsx
//  Incoming proximity chat toast popup with auto-dismiss (~6s)
// ============================================================

import React, { useEffect } from 'react';
import type { ChatMessage } from '../shared/types';

interface ChatToastProps {
  toast: { id: string; message: ChatMessage };
  onReply: (senderId: string) => void;
  onDismiss: (id: string) => void;
}

export default function ChatToast({ toast, onReply, onDismiss }: ChatToastProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, 6000); // 6-second auto dismiss
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  return (
    <div
      style={{
        background: 'rgba(255, 255, 255, 0.92)',
        backdropFilter: 'blur(16px)',
        border: '1px solid rgba(255, 255, 255, 0.65)',
        borderRadius: '12px',
        padding: '10px 14px',
        boxShadow: '0 8px 24px rgba(31, 41, 55, 0.14)',
        color: '#1F2937',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        minWidth: '240px',
        maxWidth: '320px',
        animation: 'slideInToast 0.25s ease-out',
        pointerEvents: 'auto',
        fontFamily: 'var(--font-main, "Nunito", system-ui, sans-serif)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#4F6BFF' }}>
          💬 {toast.message.from.nickname}
          {toast.message.private && (
            <span
              style={{
                marginLeft: '6px',
                background: 'rgba(217, 119, 6, 0.12)',
                color: '#D97706',
                fontSize: '0.65rem',
                fontWeight: 800,
                padding: '1px 4px',
                borderRadius: '4px',
              }}
            >
              Direct
            </span>
          )}
        </span>
        <button
          onClick={() => onDismiss(toast.id)}
          style={{
            background: 'none',
            border: 'none',
            color: '#5B6475',
            cursor: 'pointer',
            fontSize: '0.8rem',
            padding: '2px',
          }}
        >
          ✕
        </button>
      </div>

      {/* Render strictly as text, never as HTML */}
      <div
        style={{
          fontSize: '0.85rem',
          color: '#1F2937',
          lineHeight: '1.35',
          wordBreak: 'break-word',
        }}
      >
        {toast.message.text}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
        <button
          onClick={() => {
            onReply(toast.message.from.id);
            onDismiss(toast.id);
          }}
          style={{
            background: 'rgba(79, 107, 255, 0.1)',
            border: '1px solid rgba(79, 107, 255, 0.25)',
            color: '#4F6BFF',
            fontSize: '0.75rem',
            fontWeight: 700,
            padding: '3px 10px',
            borderRadius: '6px',
            cursor: 'pointer',
          }}
        >
          Reply
        </button>
      </div>
    </div>
  );
}
