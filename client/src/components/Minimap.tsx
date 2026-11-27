// ============================================================
//  client/src/components/Minimap.tsx
//  Interactive Realtime Minimap for 44x28 Office Layout
// ============================================================

import React from 'react';
import { MAP_COLS, MAP_ROWS, ROOMS } from '../game/mapData';
import '../styles/Minimap.css';

interface MinimapProps {
  localCoords: { x: number; y: number };
  remotePlayers: Array<{ id: string; x: number; y: number; nickname: string }>;
  currentRoom: string;
  zoneStates?: Record<string, { participantCount: number; maxCapacity: number }>;
}

export default function Minimap({ localCoords, remotePlayers, currentRoom, zoneStates }: MinimapProps) {
  const mapW = 220;
  const mapH = 140;

  const scaleX = mapW / MAP_COLS;
  const scaleY = mapH / MAP_ROWS;

  return (
    <div className="minimap-panel" title="Office Overview Minimap">
      <div className="minimap-header">
        <span className="minimap-tag">🗺️ Minimap</span>
        <span className="minimap-room-badge">{currentRoom}</span>
      </div>

      <div className="minimap-canvas-container" style={{ width: mapW, height: mapH }}>
        {/* Room zones */}
        {ROOMS.map((room) => {
          const rx = room.x * scaleX;
          const ry = room.y * scaleY;
          const rw = room.w * scaleX;
          const rh = room.h * scaleY;

          let roomClass = 'minimap-zone-generic';
          if (room.id.startsWith('cabin')) roomClass = 'minimap-zone-cabin';
          else if (room.id === 'conference') roomClass = 'minimap-zone-conf';
          else if (room.id === 'meeting_room') roomClass = 'minimap-zone-meet';
          else if (room.id === 'reception') roomClass = 'minimap-zone-reception';
          else if (room.id === 'cafeteria') roomClass = 'minimap-zone-pantry';
          else if (room.id === 'lounge') roomClass = 'minimap-zone-lounge';

          const zState = room.call && zoneStates ? zoneStates[room.id] : undefined;

          return (
            <div
              key={room.id}
              className={`minimap-zone ${roomClass}`}
              style={{
                left: `${rx}px`,
                top: `${ry}px`,
                width: `${rw}px`,
                height: `${rh}px`,
              }}
              title={zState ? `${room.label} (${zState.participantCount}/${zState.maxCapacity})` : room.label}
            >
              <span className="minimap-zone-text">
                {room.label.split(' ')[0]}
                {zState && (
                  <span style={{ fontSize: '7px', display: 'block', color: '#6ee7b7' }}>
                    {zState.participantCount}/{zState.maxCapacity}
                  </span>
                )}
              </span>
            </div>
          );
        })}

        {/* Remote player dots */}
        {remotePlayers.map((p) => {
          const px = p.x * scaleX + scaleX / 2;
          const py = p.y * scaleY + scaleY / 2;
          return (
            <div
              key={p.id}
              className="minimap-remote-dot"
              style={{ left: `${px}px`, top: `${py}px` }}
              title={p.nickname}
            />
          );
        })}

        {/* Local player dot (me highlighted) */}
        <div
          className="minimap-local-dot"
          style={{
            left: `${localCoords.x * scaleX + scaleX / 2}px`,
            top: `${localCoords.y * scaleY + scaleY / 2}px`,
          }}
          title="You"
        >
          <div className="minimap-local-pulse" />
        </div>
      </div>
    </div>
  );
}
