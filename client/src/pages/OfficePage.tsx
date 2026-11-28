// ============================================================
//  client/src/pages/OfficePage.tsx
//  Multiplayer 2D Office World (Prompt 4: Proximity Chat & LiveKit Video)
// ============================================================

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Phaser from 'phaser';
import { OfficeScene, type OfficeSceneConfig } from '../game/OfficeScene';
import { useAuth } from '../context/AuthContext';
import {
  connectSocket,
  disconnectSocket,
  emitLeave,
  emitRename,
  getSocket,
  hasRealtimeServer,
} from '../services/socket';
import type {
  NearbyPlayer,
  ChatMessage,
  CallIncomingPayload,
  CallConnectedPayload,
  ZoneStateInfo,
} from '../shared/types';
import { DEFAULT_LPC_APPEARANCE } from '../game/lpcManifest';
import { SPAWN_POINT, ROOMS, getRoomForPosition } from '../game/mapData';
import { isTypingElement } from '../utils/keyboard';
import HUD from '../components/HUD';
import CreditsModal from '../components/CreditsModal';
import VirtualJoystick from '../components/VirtualJoystick';
import ChatPanel from '../components/ChatPanel';
import ChatToast from '../components/ChatToast';
import IncomingCallModal from '../components/IncomingCallModal';
import PreJoinModal from '../components/PreJoinModal';
import VideoTiles from '../components/VideoTiles';
import DiagnosticsModal from '../components/DiagnosticsModal';
import {
  initChatSocketListeners,
  onChatMessage,
  clearChatHistory,
  addMockMessage,
  handleDisconnect as handleChatDisconnect,
  handleReconnect as handleChatReconnect,
} from '../services/chatService';
import { livekitService } from '../services/livekitService';
import '../styles/Game.css';

export default function OfficePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, profile, token, updateProfile, setDemoUser } = useAuth();

  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const sceneRef = useRef<OfficeScene | null>(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  // Rename modal state
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [renameInput, setRenameInput] = useState('');

  // Office & player state
  const [count, setCount] = useState(1);
  const [nearby, setNearby] = useState<NearbyPlayer[]>([]);
  const [currentZoom, setCurrentZoom] = useState(1);
  const [localCoords, setLocalCoords] = useState<{ x: number; y: number }>({
    x: SPAWN_POINT.x,
    y: SPAWN_POINT.y,
  });
  const [remotePlayers, setRemotePlayers] = useState<
    Array<{ id: string; x: number; y: number; nickname: string }>
  >([]);
  const [currentRoom, setCurrentRoom] = useState('Reception');
  const [isCreditsOpen, setIsCreditsOpen] = useState(false);
  const [isDisconnected, setIsDisconnected] = useState(false);

  // Chat toasts
  const [toasts, setToasts] = useState<Array<{ id: string; message: ChatMessage }>>([]);

  // Video calls & zone calls
  const [zoneStates, setZoneStates] = useState<Record<string, ZoneStateInfo>>({});
  const [incomingCall, setIncomingCall] = useState<CallIncomingPayload | null>(null);
  const [activeCallRoom, setActiveCallRoom] = useState<string | null>(null);
  const [activeCallTitle, setActiveCallTitle] = useState<string | null>(null);
  const [callStatusMessage, setCallStatusMessage] = useState<string | null>(null);

  // Pre-join modal state
  const [pendingJoinAction, setPendingJoinAction] = useState<
    | { type: 'zone'; zoneId: string; title: string }
    | { type: 'accept-call'; callId: string; title: string }
    | null
  >(null);

  // F2 Diagnostics Panel
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false);

  // On-screen arrow pad visibility
  const [showDPad, setShowDPad] = useState(() => {
    return localStorage.getItem('groupconnect_arrowpad_visible') !== 'false';
  });

  const toggleDPad = useCallback(() => {
    setShowDPad((prev) => {
      const next = !prev;
      localStorage.setItem('groupconnect_arrowpad_visible', String(next));
      return next;
    });
  }, []);

  const officeId = id || 'default';

  const handleVirtualKey = useCallback(
    (dir: 'up' | 'down' | 'left' | 'right', pressed: boolean) => {
      sceneRef.current?.setVirtualKey(dir, pressed);
    },
    []
  );

  const handleReturnToLobby = useCallback(
    (message?: string) => {
      try {
        emitLeave();
      } catch {}
      disconnectSocket();
      livekitService.disconnect();
      clearChatHistory();
      navigate('/', { state: message ? { message } : undefined });
    },
    [navigate]
  );

  // F2 key toggle listener (only if not typing in text field)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        if (isTypingElement(e.target)) return;
        e.preventDefault();
        setIsDiagnosticsOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Poll scene for Minimap & HUD coordinate updates
  useEffect(() => {
    const timer = setInterval(() => {
      if (sceneRef.current) {
        setLocalCoords(sceneRef.current.getLocalTileCoords());
        setRemotePlayers(sceneRef.current.getRemotePlayerCoords());
        setCurrentRoom(sceneRef.current.getCurrentRoomName());
        setCurrentZoom(sceneRef.current.getZoom());
      }
    }, 120);

    return () => clearInterval(timer);
  }, []);

  // Initialize socket and Phaser game
  useEffect(() => {
    if (!containerRef.current || gameRef.current) return;

    const socket = connectSocket(token || undefined);
    initChatSocketListeners();

    const onDisconnect = () => {
      setIsDisconnected(true);
      handleChatDisconnect();
    };

    const onConnect = () => {
      setIsDisconnected(false);
      handleChatReconnect();
    };

    const onConnectError = (err: any) => {
      if (hasRealtimeServer()) {
        setIsDisconnected(true);
      }
      console.warn('[OfficePage] Socket connect error:', err);
    };

    // Video & Call socket event listeners
    const onIncomingCall = (payload: CallIncomingPayload) => {
      setIncomingCall(payload);
    };

    const onCallConnected = async (payload: CallConnectedPayload) => {
      try {
        setCallStatusMessage(null);
        setActiveCallRoom(payload.roomName);
        setActiveCallTitle(`Call: ${payload.callId.slice(0, 8)}`);

        if (payload.livekitUrl && payload.token) {
          await livekitService.connect(payload.livekitUrl, payload.token, {
            micEnabled: true,
            cameraEnabled: false,
          });
        }
      } catch (err: any) {
        console.warn('[OfficePage] LiveKit connect error:', err);
        setCallStatusMessage(err?.message || 'Failed to connect video stream');
      }
    };

    const onCallDeclined = (payload: { callId: string; reason?: string }) => {
      setIncomingCall(null);
      setCallStatusMessage(payload.reason || 'Call was declined');
      setTimeout(() => setCallStatusMessage(null), 4000);
    };

    const onCallEnded = async (payload: { callId: string; reason?: string }) => {
      setIncomingCall(null);
      setActiveCallRoom(null);
      setActiveCallTitle(null);
      await livekitService.disconnect();
      if (payload.reason) {
        setCallStatusMessage(payload.reason);
        setTimeout(() => setCallStatusMessage(null), 4000);
      }
    };

    const onZoneState = (zones: Record<string, ZoneStateInfo>) => {
      setZoneStates(zones);
    };

    socket.on('disconnect', onDisconnect);
    socket.on('connect', onConnect);
    socket.on('connect_error', onConnectError);
    socket.on('call:incoming', onIncomingCall);
    socket.on('call:connected', onCallConnected);
    socket.on('call:declined', onCallDeclined);
    socket.on('call:ended', onCallEnded);
    socket.on('zone:state', onZoneState);

    // Chat incoming message listener -> Speech bubble + Toast
    const unsubChat = onChatMessage((msg) => {
      // 1. Toast notification
      setToasts((prev) => [...prev, { id: `toast-${Date.now()}-${Math.random()}`, message: msg }]);

      // 2. In-world speech bubble above character head (~4 seconds)
      sceneRef.current?.showSpeechBubble(msg.from.id, msg.text, 4000);
    });

    (window as any).__officePage = {
      triggerToast: (msg: ChatMessage) => {
        setToasts((prev) => [...prev, { id: `toast-${Date.now()}`, message: msg }]);
      },
      addChatMessage: (msg: ChatMessage) => {
        addMockMessage(msg);
      },
      triggerIncomingCall: (payload: CallIncomingPayload) => {
        setIncomingCall(payload);
      },
      triggerConnectedCall: (payload: CallConnectedPayload) => {
        setActiveCallRoom(payload.roomName);
        setActiveCallTitle(`Conference Room Call (2/10)`);
      },
      setCallStatus: (msg: string | null) => {
        setCallStatusMessage(msg);
      },
    };

    const sceneConfig: OfficeSceneConfig = {
      nickname: profileRef.current?.nickname || 'Alex',
      appearance: profileRef.current?.appearance || DEFAULT_LPC_APPEARANCE,
      officeId,
      onCountUpdate: setCount,
      onNearbyUpdate: setNearby,
      onZoomChange: setCurrentZoom,
      onLeave: () => handleReturnToLobby(),
      onOfficeDeleted: (reason) => {
        handleReturnToLobby(reason || 'Office was deleted or access revoked.');
      },
    };

    const phaserConfig: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: containerRef.current.clientWidth || window.innerWidth,
      height: containerRef.current.clientHeight || window.innerHeight,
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
      game.scene.add(OfficeScene.KEY, OfficeScene, true, sceneConfig);
      const scene = game.scene.getScene(OfficeScene.KEY) as OfficeScene;
      sceneRef.current = scene;
      setCurrentZoom(scene.getZoom());
    });

    return () => {
      unsubChat();
      socket.off('disconnect', onDisconnect);
      socket.off('connect', onConnect);
      socket.off('connect_error', onConnectError);
      socket.off('call:incoming', onIncomingCall);
      socket.off('call:connected', onCallConnected);
      socket.off('call:declined', onCallDeclined);
      socket.off('call:ended', onCallEnded);
      socket.off('zone:state', onZoneState);

      livekitService.disconnect();
      disconnectSocket();
      game.destroy(true);
      gameRef.current = null;
      sceneRef.current = null;
    };
  }, [officeId, token, handleReturnToLobby]);

  // Compute current zone call info if player is inside a call zone
  const currentRoomDef = getRoomForPosition(localCoords.x, localCoords.y);
  const isInsideCallZone = Boolean(currentRoomDef && currentRoomDef.call);
  const zoneInfo = isInsideCallZone && currentRoomDef ? {
    zoneId: currentRoomDef.id,
    label: currentRoomDef.label,
    count: zoneStates[currentRoomDef.id]?.participantCount || 0,
    max: currentRoomDef.maxCapacity || 10,
    inCall: activeCallRoom === `zone-${officeId}-${currentRoomDef.id}`,
  } : null;

  // 1-to-1 Call Actions
  const handleStart1to1Call = (targetId: string) => {
    const socket = getSocket();
    setCallStatusMessage('Calling colleague...');
    socket.emit('call:invite', { targetId }, (res) => {
      if (!res.ok) {
        setCallStatusMessage(res.error || 'Failed to start call');
        setTimeout(() => setCallStatusMessage(null), 4000);
      }
    });
  };

  const handleAcceptIncomingCall = (callId: string) => {
    setIncomingCall(null);
    setPendingJoinAction({
      type: 'accept-call',
      callId,
      title: 'Incoming Call Setup',
    });
  };

  const handleDeclineIncomingCall = (callId: string) => {
    setIncomingCall(null);
    getSocket().emit('call:decline', { callId, reason: 'Call declined by user' });
  };

  // Pre-join modal completion
  const handleConfirmPreJoin = async (options: { micEnabled: boolean; cameraEnabled: boolean }) => {
    if (!pendingJoinAction) return;

    if (pendingJoinAction.type === 'zone') {
      const { zoneId, title } = pendingJoinAction;
      setPendingJoinAction(null);

      const socket = getSocket();
      socket.emit('zone:join', { zoneId }, async (res) => {
        if (!res.ok) {
          setCallStatusMessage(res.error || 'Failed to join zone call');
          setTimeout(() => setCallStatusMessage(null), 4000);
          return;
        }

        try {
          setActiveCallRoom(res.roomName || `zone-${officeId}-${zoneId}`);
          setActiveCallTitle(title);
          if (res.livekitUrl && res.token) {
            await livekitService.connect(res.livekitUrl, res.token, options);
          }
        } catch (err: any) {
          setCallStatusMessage(err?.message || 'Failed to connect to video room');
        }
      });
    } else if (pendingJoinAction.type === 'accept-call') {
      const { callId } = pendingJoinAction;
      setPendingJoinAction(null);

      const socket = getSocket();
      socket.emit('call:accept', { callId }, async (res) => {
        if (!res.ok) {
          setCallStatusMessage(res.error || 'Failed to accept call');
          setTimeout(() => setCallStatusMessage(null), 4000);
          return;
        }

        try {
          setActiveCallRoom(res.roomName || `call-${officeId}-${callId}`);
          setActiveCallTitle('1-to-1 Video Call');
          if (res.livekitUrl && res.token) {
            await livekitService.connect(res.livekitUrl, res.token, options);
          }
        } catch (err: any) {
          setCallStatusMessage(err?.message || 'Failed to connect to video room');
        }
      });
    }
  };

  const handleLeaveActiveCall = async () => {
    const socket = getSocket();
    if (activeCallRoom?.startsWith('zone-')) {
      socket.emit('zone:leave');
    } else {
      socket.emit('call:leave');
    }
    setActiveCallRoom(null);
    setActiveCallTitle(null);
    await livekitService.disconnect();
  };

  return (
    <div className="game-wrapper">
      {/* Network Reconnection Banner */}
      {isDisconnected && (
        <div
          style={{
            position: 'absolute',
            top: '74px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(239, 68, 68, 0.95)',
            color: '#ffffff',
            padding: '8px 20px',
            borderRadius: '8px',
            fontWeight: 700,
            fontSize: '0.85rem',
            zIndex: 1000,
            boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
          }}
        >
          📡 Network connection lost. Reconnecting to office...
        </div>
      )}

      {/* Phaser Canvas */}
      <div className="game-canvas" ref={containerRef} />

      {/* Top HUD with Minimap, Room Label, and Call Indicator */}
      <HUD
        count={count}
        nearby={nearby}
        nickname={profile?.nickname || 'Alex'}
        currentZoom={currentZoom}
        onZoomIn={() => sceneRef.current?.zoomIn()}
        onZoomOut={() => sceneRef.current?.zoomOut()}
        localCoords={localCoords}
        remotePlayers={remotePlayers}
        currentRoom={currentRoom}
        onLeave={() => handleReturnToLobby()}
        onOpenCredits={() => setIsCreditsOpen(true)}
        onRename={() => {
          setRenameInput(profile?.nickname || 'Alex');
          setIsRenameOpen(true);
        }}
        zoneCallInfo={zoneInfo}
        onJoinZoneCall={() => {
          if (zoneInfo) {
            setPendingJoinAction({
              type: 'zone',
              zoneId: zoneInfo.zoneId,
              title: `${zoneInfo.label} Call`,
            });
          }
        }}
        onStart1to1Call={handleStart1to1Call}
        zoneStates={zoneStates}
        showDPad={showDPad}
        onToggleDPad={toggleDPad}
      />

      {/* Bottom-Left Proximity Chat Panel */}
      <ChatPanel
        nearby={nearby}
        myNickname={profile?.nickname || 'Alex'}
        onStartVideoCall={handleStart1to1Call}
      />

      {/* Chat Toast Stack (bottom-left, above chat panel) */}
      <div
        style={{
          position: 'absolute',
          bottom: '100px',
          left: '24px',
          zIndex: 120,
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          pointerEvents: 'none',
        }}
      >
        {toasts.map((toast) => (
          <ChatToast
            key={toast.id}
            toast={toast}
            onReply={(senderId) => {
              const input = document.getElementById('chat-input') as HTMLInputElement | null;
              input?.focus();
            }}
            onDismiss={(toastId) => {
              setToasts((prev) => prev.filter((t) => t.id !== toastId));
            }}
          />
        ))}
      </div>

      {/* Incoming Call Popup */}
      {incomingCall && (
        <IncomingCallModal
          incoming={incomingCall}
          onAccept={handleAcceptIncomingCall}
          onDecline={handleDeclineIncomingCall}
        />
      )}

      {/* Pre-Join Dialog (Camera / Mic preview) */}
      {pendingJoinAction && (
        <PreJoinModal
          title={pendingJoinAction.title}
          onJoin={handleConfirmPreJoin}
          onCancel={() => setPendingJoinAction(null)}
        />
      )}

      {/* Active Video Call Grid (top-right panel) */}
      {activeCallRoom && (
        <VideoTiles
          roomTitle={activeCallTitle || 'Video Call'}
          onLeave={handleLeaveActiveCall}
          statusMessage={callStatusMessage}
        />
      )}

      {/* F2 Diagnostics Modal */}
      <DiagnosticsModal
        isOpen={isDiagnosticsOpen}
        onClose={() => setIsDiagnosticsOpen(false)}
        nearby={nearby}
        currentCallOrZone={activeCallRoom || (zoneInfo ? zoneInfo.label : null)}
        userId={user?.id}
      />

      {/* Credits Modal */}
      {isCreditsOpen && <CreditsModal onClose={() => setIsCreditsOpen(false)} />}

      {/* Rename Character Modal */}
      {isRenameOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(8, 12, 24, 0.72)',
            backdropFilter: 'blur(6px)',
            zIndex: 2000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={() => setIsRenameOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              const nextName = renameInput.trim();
              if (!nextName) return;
              sceneRef.current?.renameLocalPlayer(nextName);
              emitRename(nextName);
              if (localStorage.getItem('groupconnect_demo_mode') === 'true') {
                setDemoUser(nextName, profile?.appearance || DEFAULT_LPC_APPEARANCE, user?.id);
              } else {
                await updateProfile(nextName, profile?.appearance || DEFAULT_LPC_APPEARANCE);
              }
              setIsRenameOpen(false);
            }}
            style={{
              background: '#161f38',
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: '16px',
              padding: '24px',
              width: '100%',
              maxWidth: '360px',
              boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
              color: '#ffffff',
            }}
          >
            <h3 style={{ margin: '0 0 8px 0', fontSize: '1.15rem', fontWeight: 700 }}>
              ✏️ Change Character Name
            </h3>
            <p style={{ margin: '0 0 16px 0', fontSize: '0.85rem', color: '#94a3b8' }}>
              Other colleagues in the room will see your new name immediately.
            </p>
            <input
              type="text"
              value={renameInput}
              onChange={(e) => setRenameInput(e.target.value)}
              maxLength={20}
              autoFocus
              placeholder="Enter nickname..."
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.2)',
                background: '#0f1629',
                color: '#ffffff',
                fontSize: '0.95rem',
                marginBottom: '16px',
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setIsRenameOpen(false)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255,255,255,0.18)',
                  background: 'transparent',
                  color: '#cbd5e1',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#6366f1',
                  color: '#ffffff',
                  cursor: 'pointer',
                  fontWeight: 700,
                }}
              >
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

      {/* On-Screen Arrow Pad */}
      <VirtualJoystick
        visible={showDPad}
        onToggle={toggleDPad}
        onKey={handleVirtualKey}
      />
    </div>
  );
}
