// ============================================================
//  client/src/components/HUD.tsx
//  Clean HUD with Zoom controls (+ / -), Minimap, and Room Info
// ============================================================

import React from 'react';
import type { NearbyPlayer } from '../shared/types';
import Minimap from './Minimap';
import '../styles/HUD.css';

interface HUDProps {
  count: number;
  nearby: NearbyPlayer[];
  nickname: string;
  currentZoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  localCoords: { x: number; y: number };
  remotePlayers: Array<{ id: string; x: number; y: number; nickname: string }>;
  currentRoom: string;
  onLeave: () => void;
  onOpenCredits: () => void;
  onRename?: () => void;
  zoneCallInfo?: { zoneId: string; label: string; count: number; max: number; inCall: boolean } | null;
  onJoinZoneCall?: () => void;
  onStart1to1Call?: (targetId: string) => void;
  zoneStates?: Record<string, { participantCount: number; maxCapacity: number }>;
  showDPad?: boolean;
  onToggleDPad?: () => void;
}

export default function HUD({
  count,
  nearby,
  nickname,
  currentZoom,
  onZoomIn,
  onZoomOut,
  localCoords,
  remotePlayers,
  currentRoom,
  onLeave,
  onOpenCredits,
  onRename,
  zoneCallInfo,
  onJoinZoneCall,
  onStart1to1Call,
  zoneStates,
  showDPad,
  onToggleDPad,
}: HUDProps) {
  return (
    <>
      {/* Top bar */}
      <header className="hud-topbar">
        <div className="hud-brand">
          <span className="hud-badge">🏢 Office</span>
          <span className="hud-logo">GroupConnect</span>
        </div>

        <div className="hud-center">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span className="hud-nick">👤 {nickname}</span>
            {onRename && (
              <button
                onClick={onRename}
                title="Change Character Name"
                style={{
                  background: 'rgba(255,255,255,0.12)',
                  border: '1px solid rgba(255,255,255,0.25)',
                  color: '#ffffff',
                  borderRadius: '6px',
                  padding: '2px 8px',
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                ✏️ Rename
              </button>
            )}
          </div>
          <span className="hud-room-indicator">
            📍 {zoneCallInfo ? `${zoneCallInfo.label} (${zoneCallInfo.count}/${zoneCallInfo.max})` : currentRoom}
          </span>
          {zoneCallInfo && !zoneCallInfo.inCall && onJoinZoneCall && (
            <button
              onClick={onJoinZoneCall}
              style={{
                marginLeft: '8px',
                padding: '4px 10px',
                backgroundColor: '#6366f1',
                color: '#ffffff',
                border: 'none',
                borderRadius: '6px',
                fontWeight: 700,
                fontSize: '0.75rem',
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(99, 102, 241, 0.4)',
                animation: 'pulseJoinBtn 2s infinite',
              }}
            >
              📹 Join Call ({zoneCallInfo.count}/{zoneCallInfo.max})
            </button>
          )}
        </div>

        <div className="hud-right">
          {/* On-Screen Arrow Pad Setting Toggle */}
          {onToggleDPad && (
            <button
              id="hud-dpad-toggle-btn"
              className={`hud-dpad-toggle ${showDPad ? 'active' : ''}`}
              onClick={onToggleDPad}
              title={showDPad ? 'Hide On-Screen Arrow Pad' : 'Show On-Screen Arrow Pad'}
            >
              🕹️ Arrow Pad
            </button>
          )}

          {/* Zoom controls (+ / -) */}
          <div className="hud-zoom-controls">
            <button
              id="zoom-out-btn"
              className="hud-zoom-btn"
              onClick={onZoomOut}
              title="Zoom Out"
              aria-label="Zoom out"
            >
              −
            </button>
            <span className="hud-zoom-label">{currentZoom}x</span>
            <button
              id="zoom-in-btn"
              className="hud-zoom-btn"
              onClick={onZoomIn}
              title="Zoom In"
              aria-label="Zoom in"
            >
              +
            </button>
          </div>

          <div className="hud-count">
            <span className="hud-dot" />
            <span>{count} {count === 1 ? 'colleague' : 'colleagues'}</span>
          </div>

          <button id="leave-btn" className="hud-leave-btn" onClick={onLeave}>
            Leave Office
          </button>
        </div>
      </header>

      {/* Top-Right Corner Minimap */}
      <aside className="hud-minimap-container">
        <Minimap
          localCoords={localCoords}
          remotePlayers={remotePlayers}
          currentRoom={currentRoom}
          zoneStates={zoneStates}
        />
      </aside>

      {/* Nearby panel */}
      <aside className="hud-nearby">
        <div className="hud-nearby-header">
          <span className="nearby-icon">📡</span>
          <span className="nearby-title">Nearby People</span>
          <span className="nearby-badge">{nearby.length}</span>
        </div>
        {nearby.length === 0 ? (
          <p className="hud-nearby-empty">Walk closer to colleagues (&le; 2 tiles)</p>
        ) : (
          <ul className="hud-nearby-list">
            {nearby.map((n) => (
              <li key={n.id} className="hud-nearby-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div className="nearby-name">{n.nickname}</div>
                  <div className="nearby-dist">
                    {n.distance} {n.distance === 1 ? 'tile' : 'tiles'} away
                  </div>
                </div>
                {onStart1to1Call && (
                  <button
                    onClick={() => onStart1to1Call(n.id)}
                    style={{
                      background: 'rgba(99, 102, 241, 0.2)',
                      border: '1px solid rgba(99, 102, 241, 0.5)',
                      color: '#c7d2fe',
                      padding: '3px 8px',
                      borderRadius: '6px',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    📹 Call
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </aside>

      {/* Bottom Hint & Credit Bar */}
      <footer className="hud-bottom-bar">
        <div className="hud-controls-hint">
          <span>⌨️ Arrow keys or WASD to walk • Enter to chat • F2 for diagnostics</span>
        </div>
        <div className="hud-credit">
          <button
            className="hud-credits-btn"
            onClick={onOpenCredits}
            title="View Art & Layer Credits"
          >
            📜 Credits (Kenney & LPC)
          </button>
        </div>
      </footer>
    </>
  );
}
