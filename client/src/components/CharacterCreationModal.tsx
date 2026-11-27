// ============================================================
//  client/src/components/CharacterCreationModal.tsx
//  One-time Character Creation Step (Before Lobby Entry)
//  Locks body, skin tone, and hair once created.
// ============================================================

import React, { useState, useEffect, useRef } from 'react';
import type { Appearance } from '../shared/types';
import {
  LPC_BODY_TYPES,
  LPC_SKIN_TONES,
  LPC_HAIRSTYLES,
  LPC_HAIR_COLORS,
  LPC_OUTFITS,
  DEFAULT_LPC_APPEARANCE,
  sanitizeAppearance,
} from '../game/lpcManifest';
import { loadLayerImage } from '../game/characterRenderer';
import { getAssetUrl } from '../utils/paths';
import { getAssetUrl } from '../utils/paths';
import '../styles/CharacterCreationModal.css';

interface CharacterCreationModalProps {
  initialNickname?: string;
  initialAppearance?: Appearance;
  onCreate: (
    nickname: string,
    appearance: Appearance,
    forceLocal?: boolean
  ) => Promise<{ ok: boolean; error?: string; isMissingTable?: boolean } | boolean>;
}

export default function CharacterCreationModal({
  initialNickname = 'Alex',
  initialAppearance = DEFAULT_LPC_APPEARANCE,
  onCreate,
}: CharacterCreationModalProps) {
  const [nickname, setNickname] = useState(initialNickname);
  const [appearance, setAppearance] = useState<Appearance>(() => sanitizeAppearance(initialAppearance));
  const [isCreating, setIsCreating] = useState(false);
  const [errorDetails, setErrorDetails] = useState<{ message: string; isMissingTable?: boolean } | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  // Render ONE static front-facing sprite (Frame 18: Row 2, Col 0) on canvas
  useEffect(() => {
    let active = true;

    async function drawStaticFrontFacingSprite() {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const bodyUrl = getAssetUrl(`assets/lpc/body_${appearance.body}_${appearance.skin}.png`);
      const outfitUrl = getAssetUrl(`assets/lpc/outfit_${appearance.outfit}_${appearance.body}.png`);
      const hairUrl = getAssetUrl(`assets/lpc/hair_${appearance.hair}_${appearance.hairColor}.png`);

      try {
        const [bodyImg, outfitImg, hairImg] = await Promise.all([
          loadLayerImage(bodyUrl),
          loadLayerImage(outfitUrl),
          loadLayerImage(hairUrl),
        ]);

        if (!active) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = false;

        // LPC Walk Frame 18 (Down / Front facing): source x = 0, y = 128 (Row 2 * 64), w = 64, h = 64
        const sx = 0;
        const sy = 128;
        const sw = 64;
        const sh = 64;

        // Draw layered order: body -> outfit -> hair
        ctx.drawImage(bodyImg, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
        ctx.drawImage(outfitImg, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
        ctx.drawImage(hairImg, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      } catch (err) {
        console.warn('[CharacterCreation] Sprite draw error:', err);
      }
    }

    drawStaticFrontFacingSprite();
    return () => {
      active = false;
    };
  }, [appearance]);

  const handleCreate = async (forceLocal = false) => {
    const trimmed = nickname.trim();
    if (!trimmed) {
      setErrorDetails({ message: 'Please choose a display nickname.' });
      return;
    }
    if (trimmed.length > 16) {
      setErrorDetails({ message: 'Nickname must be 16 characters or less.' });
      return;
    }

    setErrorDetails(null);
    setIsCreating(true);
    try {
      const res = await onCreate(trimmed, appearance, forceLocal);
      if (typeof res === 'boolean') {
        if (!res) {
          setErrorDetails({ message: 'Failed to create character. Please try again.' });
        }
      } else if (!res.ok) {
        setErrorDetails({
          message: res.error || 'Failed to create character. Please try again.',
          isMissingTable: res.isMissingTable,
        });
      }
    } catch (err: any) {
      setErrorDetails({ message: err?.message || 'Error creating character' });
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="char-create-overlay">
      <div className="char-create-card">
        {/* Header */}
        <div className="char-create-header">
          <span className="char-create-badge">✨ One-Time Character Setup</span>
          <h2 className="char-create-title">Create Your Avatar</h2>
          <p className="char-create-subtitle">
            Choose your body type, skin tone, hairstyle, and starting outfit.
            Your body and skin colour are locked once created.
          </p>
        </div>

        <div className="char-create-body">
          {/* Left Column: One Static Front-Facing Preview */}
          <div className="char-create-preview-box">
            <div className="char-create-canvas-frame">
              <canvas
                ref={previewCanvasRef}
                width={160}
                height={160}
                className="char-create-canvas"
              />
            </div>
            <div className="char-create-preview-pill">
              <span className="char-create-preview-name">{nickname || 'Alex'}</span>
              <span className="you-badge">you</span>
            </div>
            <span className="char-create-preview-hint">Static front-facing preview</span>
          </div>

          {/* Right Column: Attribute Selectors */}
          <div className="char-create-selectors">
            {/* Nickname input */}
            <div className="char-create-field">
              <label className="char-create-label">Display Nickname</label>
              <input
                type="text"
                className="char-create-input"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={16}
                placeholder="Your office nickname"
              />
            </div>

            {/* Body Type */}
            <div className="char-create-field">
              <label className="char-create-label">Body Type (Locked after creation)</label>
              <div className="char-create-options-row">
                {LPC_BODY_TYPES.map((b) => (
                  <button
                    key={b.id}
                    className={`char-create-pill-btn ${appearance.body === b.id ? 'active' : ''}`}
                    onClick={() => setAppearance({ ...appearance, body: b.id as any })}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Skin Tone */}
            <div className="char-create-field">
              <label className="char-create-label">Skin Tone (Locked after creation)</label>
              <div className="char-create-options-grid">
                {LPC_SKIN_TONES.map((s) => (
                  <button
                    key={s.id}
                    className={`char-create-option-card ${appearance.skin === s.id ? 'active' : ''}`}
                    onClick={() => setAppearance({ ...appearance, skin: s.id })}
                  >
                    <span className="char-create-tone-name">{s.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Hairstyle */}
            <div className="char-create-field">
              <label className="char-create-label">Hairstyle (Locked after creation)</label>
              <div className="char-create-options-grid">
                {LPC_HAIRSTYLES.map((h) => (
                  <button
                    key={h.id}
                    className={`char-create-option-card ${appearance.hair === h.id ? 'active' : ''}`}
                    onClick={() => setAppearance({ ...appearance, hair: h.id })}
                  >
                    <span className="char-create-tone-name">{h.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Hair Colour */}
            <div className="char-create-field">
              <label className="char-create-label">Hair Colour (Locked after creation)</label>
              <div className="char-create-options-grid">
                {LPC_HAIR_COLORS.map((c) => (
                  <button
                    key={c.id}
                    className={`char-create-option-card ${appearance.hairColor === c.id ? 'active' : ''}`}
                    onClick={() => setAppearance({ ...appearance, hairColor: c.id })}
                  >
                    <span className="char-create-tone-name">{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Initial Outfit */}
            <div className="char-create-field">
              <label className="char-create-label">Starting Outfit (Can be changed in Wardrobe)</label>
              <div className="char-create-outfits-grid">
                {LPC_OUTFITS.map((o) => (
                  <button
                    key={o.id}
                    className={`char-create-outfit-card ${appearance.outfit === o.id ? 'active' : ''}`}
                    onClick={() => setAppearance({ ...appearance, outfit: o.id })}
                    title={o.label}
                  >
                    <img src={o.thumbUrl} alt={o.label} className="char-create-outfit-thumb" />
                    <span className="char-create-outfit-name">{o.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {errorDetails && (
          <div className="char-create-error" style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px 16px' }}>
            <div>⚠️ {errorDetails.message}</div>
            {errorDetails.isMissingTable && (
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '4px', alignItems: 'center' }}>
                <a
                  href="https://supabase.com/dashboard/project/wufanmqptccwcumhtidl/sql"
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    fontSize: '12px',
                    padding: '6px 12px',
                    borderRadius: '8px',
                    background: 'rgba(37, 99, 235, 0.1)',
                    color: '#2563EB',
                    textDecoration: 'none',
                    fontWeight: 700,
                    border: '1px solid rgba(37, 99, 235, 0.3)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  ↗ Open Supabase SQL Editor
                </a>
                <button
                  type="button"
                  onClick={() => handleCreate(true)}
                  disabled={isCreating}
                  style={{
                    fontSize: '12px',
                    padding: '6px 12px',
                    borderRadius: '8px',
                    background: 'rgba(31, 41, 55, 0.08)',
                    color: '#1F2937',
                    border: '1px solid rgba(31, 41, 55, 0.25)',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  ⚡ Continue Anyway (Local Profile)
                </button>
              </div>
            )}
          </div>
        )}

        <div className="char-create-footer">
          <button
            id="create-character-btn"
            className="char-create-submit-btn"
            onClick={() => handleCreate(false)}
            disabled={isCreating}
          >
            {isCreating ? 'Creating Character...' : 'Create Character & Enter Lobby'}
          </button>
        </div>
      </div>
    </div>
  );
}
