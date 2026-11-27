// ============================================================
//  client/src/components/Game.tsx
//  Phaser Canvas Container + HUD + Minimap + HTML Overlay
// ============================================================

import React, { useRef, useEffect, useState, useCallback } from 'react';
import Phaser from 'phaser';
import { OfficeScene } from '../game/OfficeScene';
import type { OfficeSceneConfig } from '../game/OfficeScene';
import type { NearbyPlayer, Appearance } from '../shared/types';
import { disconnectSocket } from '../services/socket';
import { SPAWN_POINT } from '../game/mapData';
import HUD from './HUD';
import VirtualJoystick from './VirtualJoystick';
import CreditsModal from './CreditsModal';
import '../styles/Game.css';

interface GameProps {
  nickname: string;
  appearance: Appearance;
  officeId: string;
  onLeave: () => void;
}

const DEFAULT_OFFICE_ID = 'default';

export default function Game({ nickname, appearance, officeId, onLeave }: GameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef      = useRef<Phaser.Game | null>(null);
  const sceneRef     = useRef<OfficeScene | null>(null);

  const [count, setCount] = useState(1);
  const [nearby, setNearby] = useState<NearbyPlayer[]>([]);
  const [zoom, setZoom] = useState(1);
  const [localCoords, setLocalCoords] = useState(SPAWN_POINT);
  const [remoteCoords, setRemoteCoords] = useState<Array<{ id: string; x: number; y: number; nickname: string }>>([]);
  const [currentRoom, setCurrentRoom] = useState('Reception');
  const [isCreditsOpen, setIsCreditsOpen] = useState(false);

  const handleVirtualKey = useCallback(
    (dir: 'up' | 'down' | 'left' | 'right', pressed: boolean) => {
      sceneRef.current?.setVirtualKey(dir, pressed);
    },
    []
  );

  useEffect(() => {
    if (!containerRef.current || gameRef.current) return;

    const sceneConfig: OfficeSceneConfig = {
      nickname,
      appearance,
      officeId: officeId || DEFAULT_OFFICE_ID,
      onCountUpdate: setCount,
      onNearbyUpdate: setNearby,
      onZoomChange: setZoom,
      onLeave,
    };

    const phaserConfig: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent: containerRef.current,
      width:  containerRef.current.clientWidth  || window.innerWidth,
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
      setZoom(scene.getZoom());
    });

    // Poll scene coordinates every 200ms for minimap & room indicator
    const pollInterval = window.setInterval(() => {
      if (sceneRef.current) {
        setLocalCoords(sceneRef.current.getLocalTileCoords());
        setRemoteCoords(sceneRef.current.getRemotePlayerCoords());
        setCurrentRoom(sceneRef.current.getCurrentRoomName());
      }
    }, 200);

    return () => {
      window.clearInterval(pollInterval);
      disconnectSocket();
      game.destroy(true);
      gameRef.current = null;
      sceneRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleZoomIn = () => {
    sceneRef.current?.zoomIn();
    if (sceneRef.current) setZoom(sceneRef.current.getZoom());
  };

  const handleZoomOut = () => {
    sceneRef.current?.zoomOut();
    if (sceneRef.current) setZoom(sceneRef.current.getZoom());
  };

  return (
    <div className="game-wrapper">
      <div className="game-canvas" ref={containerRef} />
      <HUD
        count={count}
        nearby={nearby}
        nickname={nickname}
        currentZoom={zoom}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        localCoords={localCoords}
        remotePlayers={remoteCoords}
        currentRoom={currentRoom}
        onLeave={() => {
          disconnectSocket();
          onLeave();
        }}
        onOpenCredits={() => setIsCreditsOpen(true)}
      />
      <VirtualJoystick onKey={handleVirtualKey} />

      {isCreditsOpen && <CreditsModal onClose={() => setIsCreditsOpen(false)} />}
    </div>
  );
}
