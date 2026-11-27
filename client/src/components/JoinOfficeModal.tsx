// ============================================================
//  client/src/components/JoinOfficeModal.tsx
//  Modal dialog for joining an office with an invite code or link
// ============================================================

import React, { useState } from 'react';
import '../styles/LobbyModals.css';

interface JoinOfficeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJoin: (code: string) => Promise<void>;
}

export default function JoinOfficeModal({
  isOpen,
  onClose,
  onJoin,
}: JoinOfficeModalProps) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setError('Please paste an invite link or enter a 12-character invite code.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await onJoin(trimmed);
      setCode('');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to join office. Please verify the code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="lobby-modal-overlay">
      <div className="lobby-modal-card">
        <div className="lobby-modal-header">
          <div>
            <h3 className="lobby-modal-title">🔗 Join Office with Link</h3>
            <p className="lobby-modal-subtitle">
              Paste an invite link (e.g. <code>https://.../join/xyz</code>) or enter an invite code.
            </p>
          </div>
          <button className="customizer-close-btn" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="lobby-modal-body">
            {error && <div className="customizer-error">{error}</div>}

            <div className="control-group">
              <label htmlFor="invite-code-input" className="control-label">
                Invite Code or URL
              </label>
              <input
                id="invite-code-input"
                type="text"
                className="modal-input"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Paste link or code here..."
                autoFocus
              />
            </div>
          </div>

          <div className="lobby-modal-footer">
            <button
              type="button"
              className="modal-btn-cancel"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              id="confirm-join-office-btn"
              type="submit"
              className="modal-btn-confirm"
              disabled={loading}
            >
              {loading ? 'Joining...' : 'Join Office'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
