// ============================================================
//  client/src/components/VideoTiles.tsx
//  Top-Right Video Call Panel: Participant Tiles & In-Call Controls
// ============================================================

import React, { useEffect, useRef, useState } from 'react';
import {
  livekitService,
  type VideoParticipantInfo,
} from '../services/livekitService';

interface VideoTilesProps {
  roomTitle: string;
  onLeave: () => void;
  statusMessage?: string | null;
}

function ParticipantVideoTile({ participant }: { participant: VideoParticipantInfo }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (videoRef.current) {
      if (participant.videoTrack) {
        videoRef.current.srcObject = new MediaStream([participant.videoTrack]);
      } else {
        videoRef.current.srcObject = null;
      }
    }
  }, [participant.videoTrack]);

  useEffect(() => {
    if (audioRef.current && !participant.isLocal) {
      if (participant.audioTrack) {
        audioRef.current.srcObject = new MediaStream([participant.audioTrack]);
      } else {
        audioRef.current.srcObject = null;
      }
    }
  }, [participant.audioTrack, participant.isLocal]);

  return (
    <div
      style={{
        position: 'relative',
        width: '180px',
        height: '135px',
        backgroundColor: '#0f172a',
        borderRadius: '12px',
        overflow: 'hidden',
        border: participant.isSpeaking ? '2px solid #22c55e' : '1px solid rgba(255, 255, 255, 0.12)',
        boxShadow: participant.isSpeaking ? '0 0 12px rgba(34, 197, 94, 0.5)' : '0 4px 12px rgba(0, 0, 0, 0.3)',
        transition: 'all 0.2s ease',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {participant.videoTrack ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={participant.isLocal}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: participant.isLocal ? 'scaleX(-1)' : 'none',
          }}
        />
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '6px',
            color: '#94a3b8',
          }}
        >
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              backgroundColor: participant.isLocal ? '#4f46e5' : '#334155',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '1.1rem',
            }}
          >
            {participant.name.slice(0, 2).toUpperCase()}
          </div>
        </div>
      )}

      {/* Remote Audio Track Element */}
      {!participant.isLocal && <audio ref={audioRef} autoPlay />}

      {/* Name and Mute Pill */}
      <div
        style={{
          position: 'absolute',
          bottom: '6px',
          left: '6px',
          right: '6px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: 'rgba(0, 0, 0, 0.65)',
          backdropFilter: 'blur(4px)',
          padding: '2px 8px',
          borderRadius: '6px',
          fontSize: '0.72rem',
          color: '#ffffff',
          fontWeight: 600,
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '120px' }}>
          {participant.name} {participant.isLocal ? '(You)' : ''}
        </span>
        <span>{participant.isMuted ? '🔇' : participant.isSpeaking ? '🟢' : '🎤'}</span>
      </div>
    </div>
  );
}

export default function VideoTiles({ roomTitle, onLeave, statusMessage }: VideoTilesProps) {
  const [participants, setParticipants] = useState<VideoParticipantInfo[]>([]);
  const [isMicOn, setIsMicOn] = useState(true);
  const [isCamOn, setIsCamOn] = useState(false);

  useEffect(() => {
    const unsub = livekitService.onParticipantsChange((list) => {
      setParticipants(list);
      const local = list.find((p) => p.isLocal);
      if (local) {
        setIsMicOn(!local.isMuted);
        setIsCamOn(Boolean(local.videoTrack));
      }
    });
    return unsub;
  }, []);

  const handleToggleMic = async () => {
    const nextState = !isMicOn;
    const ok = await livekitService.setMicrophoneEnabled(nextState);
    if (ok) setIsMicOn(nextState);
  };

  const handleToggleCam = async () => {
    const nextState = !isCamOn;
    const ok = await livekitService.setCameraEnabled(nextState);
    if (ok) setIsCamOn(nextState);
  };

  return (
    <div
      style={{
        position: 'absolute',
        top: '80px',
        right: '24px',
        zIndex: 100,
        backgroundColor: 'rgba(255, 255, 255, 0.88)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: '1px solid rgba(255, 255, 255, 0.65)',
        borderRadius: '16px',
        padding: '12px',
        boxShadow: '0 12px 36px rgba(31, 41, 55, 0.14)',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        maxWidth: '390px',
        pointerEvents: 'auto',
        fontFamily: 'var(--font-main, "Nunito", system-ui, sans-serif)',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#1F2937' }}>
            📹 {roomTitle}
          </span>
          <span style={{ fontSize: '0.72rem', color: '#5B6475' }}>
            ({participants.length} online)
          </span>
        </div>
      </div>

      {statusMessage && (
        <div
          style={{
            backgroundColor: 'rgba(239, 68, 68, 0.2)',
            color: '#f87171',
            borderRadius: '6px',
            padding: '4px 8px',
            fontSize: '0.75rem',
            fontWeight: 600,
          }}
        >
          {statusMessage}
        </div>
      )}

      {/* Video Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: participants.length > 1 ? '1fr 1fr' : '1fr',
          gap: '8px',
          maxHeight: '300px',
          overflowY: 'auto',
        }}
      >
        {participants.map((p) => (
          <ParticipantVideoTile key={p.identity} participant={p} />
        ))}
      </div>

      {/* Bottom In-Call Controls */}
      <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginTop: '2px' }}>
        <button
          onClick={handleToggleMic}
          style={{
            flex: 1,
            padding: '7px 10px',
            borderRadius: '8px',
            border: '1px solid rgba(0, 0, 0, 0.1)',
            backgroundColor: isMicOn ? 'rgba(22, 163, 74, 0.12)' : 'rgba(220, 38, 38, 0.12)',
            color: isMicOn ? '#16A34A' : '#DC2626',
            fontWeight: 700,
            fontSize: '0.78rem',
            cursor: 'pointer',
          }}
        >
          {isMicOn ? '🎤 Mic' : '🔇 Muted'}
        </button>

        <button
          onClick={handleToggleCam}
          style={{
            flex: 1,
            padding: '7px 10px',
            borderRadius: '8px',
            border: '1px solid rgba(0, 0, 0, 0.1)',
            backgroundColor: isCamOn ? 'rgba(79, 107, 255, 0.12)' : 'rgba(100, 116, 139, 0.12)',
            color: isCamOn ? '#4F6BFF' : '#64748B',
            fontWeight: 700,
            fontSize: '0.78rem',
            cursor: 'pointer',
          }}
        >
          {isCamOn ? '📹 Camera' : '📷 Cam Off'}
        </button>

        <button
          onClick={onLeave}
          style={{
            flex: 1,
            padding: '7px 10px',
            borderRadius: '8px',
            border: 'none',
            backgroundColor: '#DC2626',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '0.78rem',
            cursor: 'pointer',
          }}
        >
          Leave
        </button>
      </div>
    </div>
  );
}
