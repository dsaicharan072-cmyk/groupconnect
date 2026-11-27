// ============================================================
//  client/src/components/LobbyNoticeBoardModal.tsx
//  Notice board displaying user's offices, invite links & removal actions
// ============================================================

import React, { useState } from 'react';
import type { OfficeSummary } from '../game/lobbyLayout';
import '../styles/LobbyModals.css';

interface LobbyNoticeBoardModalProps {
  isOpen: boolean;
  offices: OfficeSummary[];
  onClose: () => void;
  onEnterOffice: (officeId: string) => void;
  onRemoveOffice: (officeId: string) => Promise<void>;
}

export default function LobbyNoticeBoardModal({
  isOpen,
  offices,
  onClose,
  onEnterOffice,
  onRemoveOffice,
}: LobbyNoticeBoardModalProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const handleCopy = (office: OfficeSummary) => {
    const origin = window.location.origin;
    const url = `${origin}/join/${office.invite_code}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedId(office.id);
      setTimeout(() => setCopiedId(null), 2500);
    });
  };

  const handleRemove = async (officeId: string) => {
    setIsProcessing(true);
    try {
      await onRemoveOffice(officeId);
      setConfirmDeleteId(null);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="lobby-modal-overlay">
      <div className="lobby-modal-card" style={{ maxWidth: '640px' }}>
        <div className="lobby-modal-header">
          <div>
            <h3 className="lobby-modal-title">📌 Notice Board: My Offices</h3>
            <p className="lobby-modal-subtitle">
              All workspaces you own or belong to. Copy invite links or manage memberships.
            </p>
          </div>
          <button className="customizer-close-btn" onClick={onClose} aria-label="Close notice board">
            ✕
          </button>
        </div>

        <div className="lobby-modal-body">
          {offices.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--muted, #9AA6D0)' }}>
              You have not created or joined any offices yet. Walk to the Create Office door or join via invite link!
            </div>
          ) : (
            <div className="office-list-table">
              {offices.map((office) => {
                const isConfirming = confirmDeleteId === office.id;
                return (
                  <div key={office.id} className="office-list-item">
                    <div className="office-list-info">
                      <div className="office-list-name">{office.name}</div>
                      <div className="office-list-tag">
                        {office.isOwner ? '👑 Created by You (Owner)' : '👥 Member'} • Code:{' '}
                        <code>{office.invite_code}</code>
                      </div>
                    </div>

                    <div className="office-list-actions">
                      <button
                        type="button"
                        className="copy-btn"
                        onClick={() => handleCopy(office)}
                        title="Copy invite URL to clipboard"
                      >
                        {copiedId === office.id ? '✓ Copied' : '🔗 Copy Link'}
                      </button>

                      <button
                        type="button"
                        className="modal-btn-confirm"
                        style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                        onClick={() => {
                          onClose();
                          onEnterOffice(office.id);
                        }}
                      >
                        Enter →
                      </button>

                      {isConfirming ? (
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <button
                            type="button"
                            className="modal-btn-danger"
                            onClick={() => handleRemove(office.id)}
                            disabled={isProcessing}
                          >
                            {isProcessing ? '...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            className="modal-btn-cancel"
                            style={{ padding: '4px 8px', fontSize: '0.78rem' }}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="modal-btn-danger"
                          onClick={() => setConfirmDeleteId(office.id)}
                          title={office.isOwner ? 'Delete office for everyone' : 'Remove from my list'}
                        >
                          {office.isOwner ? 'Delete' : 'Remove'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lobby-modal-footer">
          <button type="button" className="modal-btn-cancel" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
