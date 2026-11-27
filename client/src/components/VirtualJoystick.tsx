// ============================================================
//  client/src/components/VirtualJoystick.tsx
//  Translucent White Glass On-Screen Arrow Pad (Prompt 5 Item 6)
// ============================================================

import React, { useState, useEffect } from 'react';
import '../styles/VirtualJoystick.css';

interface VirtualJoystickProps {
  onKey: (dir: 'up' | 'down' | 'left' | 'right', pressed: boolean) => void;
  visible?: boolean;
  onToggle?: () => void;
}

type Dir = 'up' | 'down' | 'left' | 'right';

function DPadButton({ dir, label, onKey }: { dir: Dir; label: string; onKey: VirtualJoystickProps['onKey'] }) {
  const [isPressed, setIsPressed] = useState(false);

  const handleDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsPressed(true);
    onKey(dir, true);
  };

  const handleUp = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isPressed) {
      setIsPressed(false);
      onKey(dir, false);
    }
  };

  return (
    <button
      id={`dpad-${dir}`}
      className={`dpad-btn dpad-${dir} ${isPressed ? 'pressed' : ''}`}
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onPointerLeave={handleUp}
      onPointerCancel={handleUp}
      aria-label={`Move ${dir}`}
    >
      <span className="dpad-arrow">{label}</span>
    </button>
  );
}

export default function VirtualJoystick({ onKey, visible: controlledVisible, onToggle }: VirtualJoystickProps) {
  const [internalVisible, setInternalVisible] = useState(() => {
    return localStorage.getItem('groupconnect_arrowpad_visible') !== 'false';
  });

  const isVisible = controlledVisible !== undefined ? controlledVisible : internalVisible;

  const handleToggle = () => {
    const next = !isVisible;
    if (controlledVisible === undefined) {
      setInternalVisible(next);
    }
    localStorage.setItem('groupconnect_arrowpad_visible', String(next));
    if (onToggle) onToggle();
  };

  // If hidden, show subtle restore button
  if (!isVisible) {
    return (
      <div
        className="dpad-restore-root"
        onPointerDown={(e) => e.stopPropagation()}
        title="Show On-Screen Arrow Pad"
      >
        <button
          id="dpad-restore-btn"
          className="dpad-restore-btn"
          onClick={handleToggle}
          aria-label="Show Arrow Pad"
        >
          🕹️
        </button>
      </div>
    );
  }

  return (
    <div
      className="dpad-root"
      aria-label="On-screen directional pad"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="dpad-card">
        <div className="dpad-header">
          <span className="dpad-title">🕹️ Move</span>
          <button
            id="dpad-hide-btn"
            className="dpad-hide-btn"
            onClick={handleToggle}
            title="Hide Arrow Pad"
            aria-label="Hide Arrow Pad"
          >
            ✕
          </button>
        </div>

        <div className="dpad-grid">
          <div className="dpad-row dpad-row-top">
            <DPadButton dir="up" label="▲" onKey={onKey} />
          </div>
          <div className="dpad-row dpad-row-middle">
            <DPadButton dir="left" label="◀" onKey={onKey} />
            <div className="dpad-center" />
            <DPadButton dir="right" label="▶" onKey={onKey} />
          </div>
          <div className="dpad-row dpad-row-bottom">
            <DPadButton dir="down" label="▼" onKey={onKey} />
          </div>
        </div>
      </div>
    </div>
  );
}
