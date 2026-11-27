// ============================================================
//  client/src/components/CreateOfficeModal.tsx
//  Modal dialog for creating a new virtual office
// ============================================================

import React, { useState } from 'react';
import '../styles/LobbyModals.css';

interface CreateOfficeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (name: string) => Promise<void>;
}

export default function CreateOfficeModal({
  isOpen,
  onClose,
  onCreate,
}: CreateOfficeModalProps) {
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter an office name.');
      return;
    }
    if (trimmed.length > 40) {
      setError('Office name must be 40 characters or less.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await onCreate(trimmed);
      setName('');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to create office.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="lobby-modal-overlay">
      <div className="lobby-modal-card">
        <div className="lobby-modal-header">
          <div>
            <h3 className="lobby-modal-title">🏢 Create a Virtual Office</h3>
            <p className="lobby-modal-subtitle">
              Name your new office space. You can invite colleagues with a sharable link.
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
              <label htmlFor="office-name-input" className="control-label">
                Office Name (1–40 chars)
              </label>
              <input
                id="office-name-input"
                type="text"
                className="modal-input"
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Design Studio, Core Team HQ"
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
              id="confirm-create-office-btn"
              type="submit"
              className="modal-btn-confirm"
              disabled={loading}
            >
              {loading ? 'Creating...' : 'Create Office'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
