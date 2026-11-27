// ============================================================
//  client/src/pages/LobbyPage.tsx
//  Walkable Lobby Hub with Wardrobe Changing Room,
//  One-Time Character Creation, and Office Doors (Prompt 5)
// ============================================================

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Phaser from 'phaser';
import { LobbyScene, type LobbySceneConfig } from '../game/LobbyScene';
import { useAuth } from '../context/AuthContext';
import {
  fetchUserOffices,
  createOffice,
  joinOfficeByCode,
  removeOffice,
} from '../services/officeService';
import type { OfficeSummary } from '../game/lobbyLayout';
import { DEFAULT_LPC_APPEARANCE } from '../game/lpcManifest';
import WardrobeModal from '../components/WardrobeModal';
import CharacterCreationModal from '../components/CharacterCreationModal';
import CreateOfficeModal from '../components/CreateOfficeModal';
import JoinOfficeModal from '../components/JoinOfficeModal';
import LobbyNoticeBoardModal from '../components/LobbyNoticeBoardModal';
import CreditsModal from '../components/CreditsModal';
import VirtualJoystick from '../components/VirtualJoystick';
import '../styles/LobbyPage.css';

export default function LobbyPage() {
  const { user, profile, updateOutfit, completeCharacterCreation, signOut, isOnboarding } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const sceneRef = useRef<LobbyScene | null>(null);

  const [offices, setOffices] = useState<OfficeSummary[]>([]);
  const [isWardrobeOpen, setIsWardrobeOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isJoinOpen, setIsJoinOpen] = useState(false);
  const [isNoticeBoardOpen, setIsNoticeBoardOpen] = useState(false);
  const [isCreditsOpen, setIsCreditsOpen] = useState(false);
  const [alertMessage, setAlertMessage] = useState<string | null>(
    (location.state as any)?.message || null
  );

  const userId = user?.id || 'demo-user-123';

  // Refresh office memberships
  const refreshOffices = useCallback(async () => {
    try {
      const list = await fetchUserOffices(userId);
      setOffices(list);
      if (sceneRef.current) {
        sceneRef.current.renderDoorSlots(list);
      }
    } catch (err) {
      console.warn('[LobbyPage] Failed to fetch offices:', err);
    }
  }, [userId]);

  const handleVirtualKey = useCallback(
    (dir: 'up' | 'down' | 'left' | 'right', pressed: boolean) => {
      sceneRef.current?.setVirtualKey(dir, pressed);
    },
    []
  );

  // Initialize Phaser Lobby Scene
  useEffect(() => {
    if (!containerRef.current || gameRef.current) return;

    let mounted = true;

    async function startLobby() {
      const initialOffices = await fetchUserOffices(userId);
      if (!mounted) return;
      setOffices(initialOffices);

      const sceneConfig: LobbySceneConfig = {
        nickname: profile?.nickname || 'Alex',
        appearance: profile?.appearance || DEFAULT_LPC_APPEARANCE,
        offices: initialOffices,
        onEnterOffice: (officeId) => {
          navigate(`/office/${officeId}`);
        },
        onOpenCustomizer: () => {
          sceneRef.current?.openWardrobeView();
          setIsWardrobeOpen(true);
        },
        onCreateOffice: () => setIsCreateOpen(true),
        onJoinOffice: () => setIsJoinOpen(true),
        onOpenNoticeBoard: () => setIsNoticeBoardOpen(true),
      };

      const phaserConfig: Phaser.Types.Core.GameConfig = {
        type: Phaser.AUTO,
        parent: containerRef.current!,
        width: containerRef.current!.clientWidth || window.innerWidth,
        height: containerRef.current!.clientHeight || window.innerHeight,
        backgroundColor: '#141a2e',
        pixelArt: true,
        roundPixels: true,
        antialias: false,
        scene: [],
        scale: {
          mode: Phaser.Scale.RESIZE,
          autoCenter: Phaser.Scale.CENTER_BOTH,
        },
        banner: false,
      };

      const game = new Phaser.Game(phaserConfig);
      gameRef.current = game;

      game.events.once('ready', () => {
        game.scene.add(LobbyScene.KEY, LobbyScene, true, sceneConfig);
        const scene = game.scene.getScene(LobbyScene.KEY) as LobbyScene;
        sceneRef.current = scene;
      });
    }

    startLobby();

    return () => {
      mounted = false;
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
        sceneRef.current = null;
      }
    };
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Create Office Handler
  const handleCreateOffice = async (name: string) => {
    try {
      const newOffice = await createOffice(userId, name);
      if (newOffice) {
        await refreshOffices();
        setIsCreateOpen(false);
      }
    } catch (err: any) {
      alert(err?.message || 'Failed to create office');
    }
  };

  // Join Office Handler
  const handleJoinOffice = async (code: string) => {
    try {
      const office = await joinOfficeByCode(userId, code);
      if (office) {
        await refreshOffices();
        setIsJoinOpen(false);
        navigate(`/office/${office.id}`);
      }
    } catch (err: any) {
      alert(err?.message || 'Failed to join office');
    }
  };

  // Remove Office Handler
  const handleRemoveOffice = async (officeId: string) => {
    try {
      const ok = await removeOffice(userId, officeId);
      if (ok) {
        await refreshOffices();
      }
    } catch (err: any) {
      alert(err?.message || 'Failed to remove office');
    }
  };

  // Wardrobe: Preview outfit live on player character at mirror
  const handlePreviewOutfit = (outfitId: string) => {
    sceneRef.current?.previewOutfit(outfitId);
  };

  // Wardrobe: Save outfit using RPC
  const handleSaveOutfit = async (outfitId: string): Promise<boolean> => {
    const updated = await updateOutfit({ outfit: outfitId });
    if (updated) {
      sceneRef.current?.saveOutfit(updated);
      return true;
    }
    return false;
  };

  // Wardrobe: Revert back to saved outfit
  const handleRevertOutfit = () => {
    sceneRef.current?.revertOutfit();
  };

  // One-time Character Creation completion
  const handleCompleteCharacterCreation = async (nickname: string, appearance: any): Promise<boolean> => {
    const res = await completeCharacterCreation(nickname, appearance);
    if (res.ok && sceneRef.current) {
      sceneRef.current.updateAppearance(appearance);
    }
    return res.ok;
  };

  return (
    <div className="lobby-wrapper">
      {/* Alert Banner if redirected with message */}
      {alertMessage && (
        <div className="lobby-banner-alert">
          <span>⚠️ {alertMessage}</span>
          <button
            onClick={() => setAlertMessage(null)}
            style={{
              marginLeft: '12px',
              background: 'none',
              border: 'none',
              color: '#ffffff',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Top Header */}
      <header className="lobby-topbar">
        <div className="lobby-brand">
          <span className="lobby-badge">🏰 Personal Hub</span>
          <h1 className="lobby-title" style={{ margin: 0 }}>GroupConnect Lobby</h1>
        </div>

        <div className="lobby-user-chip">
          <span>👤 {profile?.nickname || 'Alex'}</span>
        </div>

        <div className="lobby-actions">
          <button
            id="dressing-room-btn"
            className="lobby-btn"
            onClick={() => {
              sceneRef.current?.openWardrobeView();
              setIsWardrobeOpen(true);
            }}
            title="Open Wardrobe"
          >
            👔 Wardrobe
          </button>
          <button
            id="notice-board-btn"
            className="lobby-btn"
            onClick={() => setIsNoticeBoardOpen(true)}
            title="View Notice Board"
          >
            📌 My Offices ({offices.length})
          </button>
          <button
            id="signout-btn"
            className="lobby-btn lobby-btn-signout"
            onClick={() => signOut()}
            title="Sign out of account"
          >
            🚪 Sign Out
          </button>
        </div>
      </header>

      {/* Canvas Mount */}
      <div className="lobby-canvas" ref={containerRef} />

      {/* Virtual D-Pad for Mobile & Onscreen Controls */}
      <VirtualJoystick onKey={handleVirtualKey} />

      {/* Bottom Hint Footer */}
      <footer className="lobby-bottom-bar">
        <div className="lobby-hint-text">
          <span>⌨️ Arrow keys or WASD to walk • Press E at doors or mirror to interact</span>
        </div>
        <div className="lobby-credit">
          <button
            className="lobby-credits-link"
            onClick={() => setIsCreditsOpen(true)}
            style={{ background: 'none', border: 'none', color: '#9aa6d0', cursor: 'pointer', textDecoration: 'underline' }}
          >
            📜 Credits (Kenney & LPC)
          </button>
        </div>
      </footer>

      {/* Wardrobe (Changing room mirror: shows outfit only, live on own character at mirror) */}
      {isWardrobeOpen && (
        <WardrobeModal
          currentOutfit={profile?.appearance?.outfit || DEFAULT_LPC_APPEARANCE.outfit}
          onPreviewOutfit={handlePreviewOutfit}
          onSaveOutfit={handleSaveOutfit}
          onRevertOutfit={handleRevertOutfit}
          onClose={() => {
            sceneRef.current?.closeWardrobeView();
            setIsWardrobeOpen(false);
          }}
        />
      )}


      {/* Create Office Dialog */}
      <CreateOfficeModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreate={handleCreateOffice}
      />

      {/* Join Office Dialog */}
      <JoinOfficeModal
        isOpen={isJoinOpen}
        onClose={() => setIsJoinOpen(false)}
        onJoin={handleJoinOffice}
      />

      {/* Notice Board Dialog */}
      <LobbyNoticeBoardModal
        isOpen={isNoticeBoardOpen}
        offices={offices}
        onClose={() => setIsNoticeBoardOpen(false)}
        onEnterOffice={(id) => {
          setIsNoticeBoardOpen(false);
          navigate(`/office/${id}`);
        }}
        onRemoveOffice={handleRemoveOffice}
      />

      {/* Credits Dialog */}
      {isCreditsOpen && <CreditsModal onClose={() => setIsCreditsOpen(false)} />}
    </div>
  );
}
