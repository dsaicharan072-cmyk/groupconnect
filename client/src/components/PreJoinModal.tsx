// ============================================================
//  client/src/components/PreJoinModal.tsx
//  Pre-join dialog: mic/camera options & camera self-preview
// ============================================================

import React, { useState, useEffect, useRef } from 'react';
import { livekitService } from '../services/livekitService';

interface PreJoinModalProps {
  title: string;
  onJoin: (options: { micEnabled: boolean; cameraEnabled: boolean }) => void;
  onCancel: () => void;
}

export default function PreJoinModal({ title, onJoin, onCancel }: PreJoinModalProps) {
  const [micEnabled, setMicEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    let active = true;

    async function setupPreview() {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      if (cameraEnabled) {
        try {
          setPreviewError(null);
          const stream = await livekitService.getPreviewStream(true, false);
          if (!active) {
            stream?.getTracks().forEach((t) => t.stop());
            return;
          }
          streamRef.current = stream;
          if (videoRef.current && stream) {
            videoRef.current.srcObject = stream;
          }
        } catch (err: any) {
          console.warn('[PreJoin] Camera preview error:', err);
          setPreviewError(err?.message || 'Camera inaccessible or denied');
        }
      } else {
        if (videoRef.current) {
          videoRef.current.srcObject = null;
        }
      }
    }

    setupPreview();

    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [cameraEnabled]);

  const handleJoin = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    onJoin({ micEnabled, cameraEnabled });
  };

  const handleCancel = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    onCancel();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(31, 41, 55, 0.45)',
        backdropFilter: 'blur(10px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        fontFamily: 'var(--font-main, "Nunito", system-ui, sans-serif)',
      }}
    >
      <div
        style={{
          background: 'rgba(255, 255, 255, 0.92)',
          backdropFilter: 'blur(16px)',
          border: '1px solid rgba(255, 255, 255, 0.65)',
          borderRadius: '16px',
          padding: '24px',
          width: '100%',
          maxWidth: '420px',
          boxShadow: '0 20px 48px rgba(31, 41, 55, 0.16)',
          color: '#1F2937',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#1F2937' }}>{title}</h3>
          <button
            onClick={handleCancel}
            style={{
              background: 'none',
              border: 'none',
              color: '#5B6475',
              fontSize: '1.2rem',
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        {/* Video Preview Box */}
        <div
          style={{
            width: '100%',
            height: '210px',
            backgroundColor: '#0b0f19',
            borderRadius: '12px',
            overflow: 'hidden',
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          {cameraEnabled ? (
            previewError ? (
              <div style={{ padding: '16px', textAlign: 'center', color: '#f87171', fontSize: '0.85rem' }}>
                ⚠️ {previewError}
              </div>
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }}
              />
            )
          ) : (
            <div style={{ color: '#64748b', fontSize: '0.9rem', textAlign: 'center' }}>
              📷 Camera is turned off
            </div>
          )}
        </div>

        {/* Device Toggles */}
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
          <button
            onClick={() => setMicEnabled(!micEnabled)}
            style={{
              flex: 1,
              padding: '10px 14px',
              borderRadius: '10px',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              background: micEnabled ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)',
              color: micEnabled ? '#4ade80' : '#f87171',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            {micEnabled ? '🎤 Mic On' : '🔇 Mic Off'}
          </button>

          <button
            onClick={() => setCameraEnabled(!cameraEnabled)}
            style={{
              flex: 1,
              padding: '10px 14px',
              borderRadius: '10px',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              background: cameraEnabled ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)',
              color: cameraEnabled ? '#4ade80' : '#f87171',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            {cameraEnabled ? '📹 Camera On' : '📷 Camera Off'}
          </button>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
          <button
            onClick={handleCancel}
            style={{
              flex: 1,
              padding: '11px',
              borderRadius: '10px',
              border: '1px solid rgba(0, 0, 0, 0.12)',
              background: 'rgba(243, 244, 246, 0.9)',
              color: '#1F2937',
              fontWeight: 700,
              fontSize: '0.9rem',
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleJoin}
            style={{
              flex: 2,
              padding: '11px',
              borderRadius: '10px',
              border: 'none',
              background: '#4F6BFF',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: '0.9rem',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(79, 107, 255, 0.35)',
            }}
          >
            Join Call
          </button>
        </div>
      </div>
    </div>
  );
}
