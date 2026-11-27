// ============================================================
//  client/src/components/WardrobeModal.tsx
//  Changing Room Wardrobe Panel (Shows Outfits Only)
//  Previews live directly on player character in the room.
// ============================================================

import React, { useState } from 'react';
import { LPC_OUTFITS } from '../game/lpcManifest';
import '../styles/WardrobeModal.css';

interface WardrobeModalProps {
  currentOutfit: string;
  onPreviewOutfit: (outfitId: string) => void;
  onSaveOutfit: (outfitId: string) => Promise<boolean>;
  onRevertOutfit: () => void;
  onClose: () => void;
}

export default function WardrobeModal({
  currentOutfit,
  onPreviewOutfit,
  onSaveOutfit,
  onRevertOutfit,
  onClose,
}: WardrobeModalProps) {
  const [selectedOutfit, setSelectedOutfit] = useState(currentOutfit);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleSelectOutfit = (outfitId: string) => {
    setSelectedOutfit(outfitId);
    onPreviewOutfit(outfitId);
  };

  const handleRevert = () => {
    setSelectedOutfit(currentOutfit);
    onRevertOutfit();
    setStatusMsg('Reverted to saved outfit');
    setTimeout(() => setStatusMsg(null), 1500);
  };

  const handleSave = async () => {
    setIsSaving(true);
    setStatusMsg(null);
    try {
      const ok = await onSaveOutfit(selectedOutfit);
      if (ok) {
        setStatusMsg('Outfit saved successfully!');
        setTimeout(() => {
          onClose();
        }, 800);
      } else {
        setStatusMsg('Failed to save outfit');
      }
    } catch (err: any) {
      setStatusMsg(err?.message || 'Error saving outfit');
    } finally {
      setIsSaving(false);
    }
  };

  const handleClose = () => {
    onRevertOutfit();
    onClose();
  };

  return (
    <div className="wardrobe-drawer-container">
      <div className="wardrobe-card">
        {/* Header */}
        <div className="wardrobe-header">
          <div className="wardrobe-header-titles">
            <span className="wardrobe-badge">👔 Changing Room Mirror</span>
            <h3 className="wardrobe-title">Wardrobe</h3>
            <p className="wardrobe-subtitle">
              Select an outfit to preview live on your character standing at the mirror.
            </p>
          </div>
          <button className="wardrobe-close-btn" onClick={handleClose} aria-label="Close wardrobe">
            ✕
          </button>
        </div>

        {/* Clothing Items Grid (Clothing only, transparent thumbs, no demo person) */}
        <div className="wardrobe-grid-scroll">
          <div className="wardrobe-grid">
            {LPC_OUTFITS.map((o) => {
              const isSelected = selectedOutfit === o.id;
              return (
                <button
                  key={o.id}
                  className={`wardrobe-item-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleSelectOutfit(o.id)}
                  title={o.label}
                >
                  <div className="wardrobe-thumb-frame">
                    <img
                      src={o.thumbUrl}
                      alt={o.label}
                      className="wardrobe-clothing-thumb"
                    />
                  </div>
                  <span className="wardrobe-item-label">{o.label}</span>
                  {isSelected && <span className="wardrobe-equipped-pill">Equipped</span>}
                </button>
              );
            })}
          </div>
        </div>

        {statusMsg && <div className="wardrobe-status-banner">{statusMsg}</div>}

        {/* Footer Actions: Save and Revert */}
        <div className="wardrobe-footer">
          <button
            id="wardrobe-revert-btn"
            className="wardrobe-revert-btn"
            onClick={handleRevert}
            disabled={isSaving || selectedOutfit === currentOutfit}
          >
            Revert
          </button>
          <button
            id="wardrobe-save-btn"
            className="wardrobe-save-btn"
            onClick={handleSave}
            disabled={isSaving}
          >
            {isSaving ? 'Saving...' : 'Save Outfit'}
          </button>
        </div>
      </div>
    </div>
  );
}
