// ============================================================
//  client/src/game/OfficeScene.ts
//  Main Phaser Scene for the 44x28 Virtual Office
//  Upscaled 32px tilesets, LPC Layered characters, HTML overlay text,
//  4-tile camera margin, and zoom controls.
// ============================================================

import Phaser from 'phaser';
import type { PlayerState, Appearance, NearbyPlayer } from '../shared/types';
import { TILE_SIZE } from '../shared/types';
import { canMoveTo } from './collision';
import { SPAWN_POINT, MAP_COLS, MAP_ROWS, ROOMS } from './mapData';
import { renderTilemap, type RenderedMap } from './mapRenderer';
import { ASSET_PATHS } from './assets';
import {
  createCharacterView,
  updateCharacterAnimation,
  ensureLPCSheetTexture,
  type CharacterView,
} from './characterRenderer';
import { connectSocket, emitJoin, emitMove, getSocket, getMeshChannel, LOCAL_TAB_ID } from '../services/socket';
import { isTypingElement } from '../utils/keyboard';

const MOVE_INTERVAL_MS = 90;
const INTERP_SPEED = 9;
const ZOOM_STORAGE_KEY = 'groupconnect_zoom';

export interface OfficeSceneConfig {
  nickname: string;
  appearance: Appearance;
  officeId: string;
  onCountUpdate: (count: number) => void;
  onNearbyUpdate: (nearby: NearbyPlayer[]) => void;
  onLeave?: () => void;
  onOfficeDeleted?: (reason: string) => void;
  onZoomChange?: (zoom: number) => void;
}

interface RemotePlayer {
  id: string;
  nickname: string;
  appearance: Appearance;
  px: number;
  py: number;
  tx: number;
  ty: number;
  facing: 'left' | 'right' | 'up' | 'down';
  view: CharacterView;
  isMoving: boolean;
}

export function getAllowedZoomSteps(): number[] {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const steps = [1];
  if (Number.isInteger(1.5 * dpr)) {
    steps.push(1.5);
  }
  steps.push(2);
  return steps;
}

export class OfficeScene extends Phaser.Scene {
  private config!: OfficeSceneConfig;

  // Local player
  private localTileX = SPAWN_POINT.x;
  private localTileY = SPAWN_POINT.y;
  private localFacing: 'left' | 'right' | 'up' | 'down' = 'down';
  private localView!: CharacterView;
  private isMoving = false;

  // Input
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
  };
  private interactKey!: Phaser.Input.Keyboard.Key;
  private moveThrottle = 0;
  private virtualKeys = { up: false, down: false, left: false, right: false };

  // Exit door trigger & prompt
  private isNearExit = false;
  private exitPromptEl: HTMLDivElement | null = null;

  // Remote players
  private remotePlayers = new Map<string, RemotePlayer>();

  // Map references
  private renderedMap!: RenderedMap;

  // HTML Overlay elements
  private htmlOverlayEl: HTMLDivElement | null = null;
  private playerOverlayPills = new Map<CharacterView, HTMLDivElement>();
  private speechBubbles = new Map<string, { el: HTMLDivElement; expiresAt: number; senderId: string }>();
  private speakingPlayers = new Set<string>();

  // Zoom state
  private currentZoom = 1;

  static readonly KEY = 'OfficeScene';

  constructor() {
    super({ key: OfficeScene.KEY });
  }

  init(config: OfficeSceneConfig): void {
    this.config = config;
  }

  preload(): void {
    // 1. Tiled JSON map
    this.load.tilemapTiledJSON('office', ASSET_PATHS.officeMap);

    // 2. 32x32 Tilesets
    this.load.image('rpg_tiles', ASSET_PATHS.rpgSheet);
    this.load.image('indoor_tiles', ASSET_PATHS.indoorSheet);
    this.load.image('custom_tiles', ASSET_PATHS.customSheet);

    // 3. Prompt 5 Outdoor Scenery Assets
    this.load.image('asphalt', ASSET_PATHS.outdoorAsphalt);
    this.load.image('parking_line', ASSET_PATHS.outdoorParkingLine);
    this.load.image('car_red', ASSET_PATHS.outdoorCarRed);
    this.load.image('car_blue', ASSET_PATHS.outdoorCarBlue);
    this.load.image('car_silver', ASSET_PATHS.outdoorCarSilver);
    this.load.image('car_yellow', ASSET_PATHS.outdoorCarYellow);
    this.load.image('tree_planter', ASSET_PATHS.outdoorTreePlanter);
    this.load.image('bench_wood', ASSET_PATHS.outdoorBench);
    this.load.image('flower_bed', ASSET_PATHS.outdoorFlowerBed);
    this.load.image('stone_path', ASSET_PATHS.outdoorStonePath);
    this.load.image('fountain', ASSET_PATHS.outdoorFountain);
    this.load.image('water_canal_1', ASSET_PATHS.outdoorWater1);
    this.load.image('water_canal_2', ASSET_PATHS.outdoorWater2);
    this.load.image('bridge_stone', ASSET_PATHS.outdoorBridge);

    // 4. Pre-trigger texture compositing for local player
    ensureLPCSheetTexture(this, this.config.appearance).catch(() => {});
  }

  create(): void {
    // 1. Render Prompt 5 Outdoor Surroundings (10-tile margin)
    this.renderOutdoorScenery();

    // 2. Render Tiled map layers
    this.renderedMap = renderTilemap(this);

    // 3. Setup HTML overlay container
    this.setupHtmlOverlay();

    // 4. Setup Camera & 10-tile margin bounds
    this.setupCamera();

    // 4. Create Local Player
    const startPx = this.localTileX * TILE_SIZE + TILE_SIZE / 2;
    const startPy = this.localTileY * TILE_SIZE + TILE_SIZE;

    this.localView = createCharacterView(
      this,
      startPx,
      startPy,
      this.config.appearance,
      this.config.nickname,
      true
    );

    // Camera follow local player
    this.cameras.main.startFollow(this.localView.container, true, 0.15, 0.15);

    // 5. Setup Controls
    if (this.input.keyboard) {
      (this.input.keyboard as any).preventDefault = false;
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = {
        up:    this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        down:  this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        left:  this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        right: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      };
      this.interactKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
      // Remove all default key captures so browser input events are untouched
      this.input.keyboard.clearCaptures();

      const onFocusIn = (e: FocusEvent) => {
        if (isTypingElement(e.target)) {
          if (this.input.keyboard) {
            this.input.keyboard.enabled = false;
            this.input.keyboard.resetKeys();
          }
          if (this.isMoving) {
            this.isMoving = false;
            updateCharacterAnimation(this.localView, false, this.localFacing);
          }
        }
      };
      const onFocusOut = () => {
        if (this.input.keyboard && !isTypingElement()) {
          this.input.keyboard.enabled = true;
        }
      };
      window.addEventListener('focusin', onFocusIn);
      window.addEventListener('focusout', onFocusOut);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        window.removeEventListener('focusin', onFocusIn);
        window.removeEventListener('focusout', onFocusOut);
      });
    }

    // Mouse wheel zoom
    this.input.on('wheel', (_pointer: any, _objs: any, _dx: number, dy: number) => {
      if (dy < 0) this.zoomIn();
      else if (dy > 0) this.zoomOut();
    });

    // Window resize handler
    this.scale.on('resize', () => {
      this.refreshCameraBounds();
    });

    // Expose for QA automation
    (window as any).__officeScene = this;

    // 6. Socket listeners & join
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.shutdown, this);

    const socket = connectSocket();
    this.setupSocketListeners(socket);
    emitJoin({
      nickname:   this.config.nickname,
      appearance: this.config.appearance,
      officeId:   this.config.officeId,
    });
  }

  private setupHtmlOverlay(): void {
    const parent = this.game.canvas.parentElement;
    if (!parent) return;

    let overlay = parent.querySelector<HTMLDivElement>('.game-html-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'game-html-overlay';
      parent.appendChild(overlay);
    }
    this.htmlOverlayEl = overlay;

    // Create exit prompt element in HTML overlay
    this.exitPromptEl = document.createElement('div');
    this.exitPromptEl.className = 'inworld-action-banner';
    this.exitPromptEl.innerHTML = '🚪 Exit to Lobby • Press E';
    this.exitPromptEl.style.display = 'none';
    this.htmlOverlayEl.appendChild(this.exitPromptEl);
  }

  private setupCamera(): void {
    this.refreshCameraBounds();

    // Determine initial zoom
    const allowed = getAllowedZoomSteps();
    const saved = localStorage.getItem(ZOOM_STORAGE_KEY);
    const parsed = saved ? parseFloat(saved) : NaN;

    if (!isNaN(parsed) && allowed.includes(parsed)) {
      this.currentZoom = parsed;
    } else if (window.innerWidth >= 1280) {
      this.currentZoom = 1;
    } else {
      this.currentZoom = allowed[0];
    }

    this.cameras.main.setZoom(this.currentZoom);
    this.config.onZoomChange?.(this.currentZoom);
  }

  private refreshCameraBounds(): void {
    const margin = 10 * TILE_SIZE; // 10 tiles = 320px margin for outdoor surroundings
    const mapW = MAP_COLS * TILE_SIZE;
    const mapH = MAP_ROWS * TILE_SIZE;
    this.cameras.main.setBounds(-margin, -margin, mapW + margin * 2, mapH + margin * 2);
  }

  private renderOutdoorScenery(): void {
    // 1. Create looping water animation if not yet registered
    if (!this.anims.exists('water_canal_flow')) {
      this.anims.create({
        key: 'water_canal_flow',
        frames: [
          { key: 'water_canal_1' },
          { key: 'water_canal_2' },
        ],
        frameRate: 2,
        repeat: -1,
      });
    }

    const minX = -10;
    const maxX = MAP_COLS + 9;
    const minY = -10;
    const maxY = MAP_ROWS + 9;

    const DEPTH_GROUND = -30;
    const DEPTH_WATER = -25;
    const DEPTH_PATH = -22;
    const DEPTH_DECOR = -15;

    // --- TERRAIN TILES ---
    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        // Skip inside building interior (0 <= tx < MAP_COLS && 0 <= ty < MAP_ROWS)
        if (tx >= 0 && tx < MAP_COLS && ty >= 0 && ty < MAP_ROWS) {
          continue;
        }

        const px = tx * TILE_SIZE + TILE_SIZE / 2;
        const py = ty * TILE_SIZE + TILE_SIZE / 2;

        // A. West Canal: running along x = -8 to -6
        if (tx >= -8 && tx <= -6) {
          // Flowing animated water sprite
          const waterSprite = this.add.sprite(px, py, 'water_canal_1').setDepth(DEPTH_WATER);
          waterSprite.play('water_canal_flow');

          // Bridge at ty = 14 across canal
          if (ty === 14 && tx === -7) {
            this.add.image(px, py, 'bridge_stone').setDepth(DEPTH_DECOR);
          }
          continue;
        }

        // B. South: Parking lot (ty >= MAP_ROWS)
        if (ty >= MAP_ROWS) {
          this.add.image(px, py, 'asphalt').setDepth(DEPTH_GROUND);

          // Parking space painted divider stripes
          const isParkingStallCol = [10, 14, 18, 22, 26, 30, 34, 38].includes(tx);
          if (isParkingStallCol && ty >= MAP_ROWS + 2 && ty <= MAP_ROWS + 5) {
            this.add.image(px, py, 'parking_line').setDepth(DEPTH_PATH);
          }
          continue;
        }

        // C. North, East, and West Park: Grass terrain
        const grassImg = this.add.image(px, py, 'rpg_tiles', 686).setDepth(DEPTH_GROUND);
        if ((tx * 3 + ty * 7) % 5 === 0) {
          grassImg.setFrame(687);
        }

        // Footpath running horizontally through North Park at ty = -5
        if (ty === -5 && tx >= -5 && tx <= MAP_COLS + 5) {
          this.add.image(px, py, 'stone_path').setDepth(DEPTH_PATH);
        }
      }
    }

    // --- PARKED CARS IN PARKING LOT ---
    const carPlacements = [
      { x: 12, y: MAP_ROWS + 3.5, sprite: 'car_red' },
      { x: 16, y: MAP_ROWS + 3.5, sprite: 'car_blue' },
      { x: 20, y: MAP_ROWS + 3.5, sprite: 'car_silver' },
      { x: 24, y: MAP_ROWS + 3.5, sprite: 'car_yellow' },
      { x: 32, y: MAP_ROWS + 3.5, sprite: 'car_red' },
      { x: 36, y: MAP_ROWS + 3.5, sprite: 'car_blue' },
    ];
    for (const car of carPlacements) {
      this.add.image(car.x * TILE_SIZE + TILE_SIZE / 2, car.y * TILE_SIZE, car.sprite).setDepth(DEPTH_DECOR);
    }

    // --- TREES IN PLANTERS ALONG PARKING LOT & SIDEWALK ---
    const southPlanters = [2, 8, 10, 14, 22, 26, 30, 38, 42];
    for (const sx of southPlanters) {
      this.add.image(sx * TILE_SIZE + TILE_SIZE / 2, (MAP_ROWS + 1) * TILE_SIZE, 'tree_planter').setDepth(DEPTH_DECOR);
    }

    // --- NORTH PARK FURNITURE & FEATURES ---
    // Fountain at center
    this.add.image(21 * TILE_SIZE + TILE_SIZE / 2, -7 * TILE_SIZE, 'fountain').setDepth(DEPTH_DECOR);

    // Wooden Benches alongside stone footpath
    const benches = [
      { x: 7, y: -6 },
      { x: 15, y: -6 },
      { x: 27, y: -6 },
      { x: 35, y: -6 },
    ];
    for (const b of benches) {
      this.add.image(b.x * TILE_SIZE + TILE_SIZE / 2, b.y * TILE_SIZE, 'bench_wood').setDepth(DEPTH_DECOR);
    }

    // Flower beds
    const flowers = [
      { x: 11, y: -6 },
      { x: 18, y: -6 },
      { x: 24, y: -6 },
      { x: 31, y: -6 },
    ];
    for (const f of flowers) {
      this.add.image(f.x * TILE_SIZE + TILE_SIZE / 2, f.y * TILE_SIZE, 'flower_bed').setDepth(DEPTH_DECOR);
    }

    // Trees in planters in north park
    const northTrees = [3, 10, 16, 26, 33, 40];
    for (const nx of northTrees) {
      this.add.image(nx * TILE_SIZE + TILE_SIZE / 2, -8 * TILE_SIZE, 'tree_planter').setDepth(DEPTH_DECOR);
    }
  }

  public zoomIn(): void {
    const steps = getAllowedZoomSteps();
    const idx = steps.indexOf(this.currentZoom);
    if (idx < steps.length - 1) {
      this.setZoom(steps[idx + 1]);
    }
  }

  public zoomOut(): void {
    const steps = getAllowedZoomSteps();
    const idx = steps.indexOf(this.currentZoom);
    if (idx > 0) {
      this.setZoom(steps[idx - 1]);
    }
  }

  public setZoom(zoom: number): void {
    const steps = getAllowedZoomSteps();
    if (steps.includes(zoom)) {
      this.currentZoom = zoom;
      this.cameras.main.setZoom(zoom);
      localStorage.setItem(ZOOM_STORAGE_KEY, String(zoom));
      this.config.onZoomChange?.(zoom);
    }
  }

  public getZoom(): number {
    return this.currentZoom;
  }

  // ---- Socket setup ----------------------------------------
  private setupSocketListeners(socket: ReturnType<typeof getSocket>): void {
    // Cross-tab / Cross-client BroadcastChannel Mesh
    const mesh = getMeshChannel();
    if (mesh) {
      mesh.onmessage = (e: MessageEvent) => {
        const data = e.data;
        if (!data || data.tabId === LOCAL_TAB_ID) return;

        if (data.type === 'mesh:join') {
          const payload = data.payload;
          if (payload) {
            this.addRemotePlayer({
              id: data.tabId,
              nickname: payload.nickname || 'Colleague',
              appearance: payload.appearance || this.config.appearance,
              x: SPAWN_POINT.x,
              y: SPAWN_POINT.y,
              facing: 'left',
              officeId: this.config.officeId,
            });
            // Respond with our current position so new peer discovers us immediately
            mesh.postMessage({
              type: 'mesh:announce',
              tabId: LOCAL_TAB_ID,
              payload: {
                nickname: this.config.nickname,
                appearance: this.config.appearance,
                x: this.localTileX,
                y: this.localTileY,
                facing: this.localFacing,
              },
            });
            this.config.onCountUpdate(this.remotePlayers.size + 1);
          }
        } else if (data.type === 'mesh:announce') {
          const payload = data.payload;
          if (payload) {
            this.addRemotePlayer({
              id: data.tabId,
              nickname: payload.nickname || 'Colleague',
              appearance: payload.appearance || this.config.appearance,
              x: payload.x || SPAWN_POINT.x,
              y: payload.y || SPAWN_POINT.y,
              facing: (payload.facing === 'right' ? 'right' : 'left'),
              officeId: this.config.officeId,
            });
            this.config.onCountUpdate(this.remotePlayers.size + 1);
          }
        } else if (data.type === 'mesh:move') {
          const payload = data.payload;
          if (payload) {
            const rp = this.remotePlayers.get(data.tabId);
            if (rp) {
              rp.tx = payload.x;
              rp.ty = payload.y;
              rp.facing = (payload.facing as any) || 'down';
              rp.isMoving = true;
            } else {
              // Lazy add if missed join
              this.addRemotePlayer({
                id: data.tabId,
                nickname: 'Colleague',
                appearance: this.config.appearance,
                x: payload.x,
                y: payload.y,
                facing: (payload.facing === 'right' ? 'right' : 'left'),
                officeId: this.config.officeId,
              });
            }
          }
        } else if (data.type === 'mesh:rename') {
          const rp = this.remotePlayers.get(data.tabId);
          if (rp && data.nickname) {
            rp.nickname = data.nickname;
            const pill = this.playerOverlayPills.get(rp.view);
            if (pill) {
              const nameSpan = pill.querySelector('.player-name');
              if (nameSpan) nameSpan.textContent = data.nickname;
            }
          }
        } else if (data.type === 'mesh:leave') {
          this.removeRemotePlayer(data.tabId);
          this.config.onCountUpdate(this.remotePlayers.size + 1);
        }
      };
    }

    socket.on('office:state', (players) => {
      if (!this.add) return;
      for (const p of players) {
        if (p.id !== socket.id) this.addRemotePlayer(p);
      }
    });

    socket.on('player:joined', (player) => {
      if (!this.add) return;
      if (player.id !== socket.id) this.addRemotePlayer(player);
    });

    socket.on('player:left', (id) => {
      this.removeRemotePlayer(id);
    });

    socket.on('player:moved', (update) => {
      const rp = this.remotePlayers.get(update.id);
      if (rp) {
        rp.tx = update.x;
        rp.ty = update.y;
        rp.facing = (update.facing as any) || 'down';
        rp.isMoving = true;
      }
    });

    socket.on('office:count', (count) => {
      this.config.onCountUpdate(count);
    });

    socket.on('proximity:update', (nearby) => {
      this.config.onNearbyUpdate(nearby);
    });

    socket.on('player:speaking', (payload) => {
      this.setPlayerSpeaking(payload.playerId, payload.isSpeaking);
    });

    socket.on('office:deleted', (reason) => {
      this.config.onOfficeDeleted?.(reason);
    });
  }

  public addTestPlayer(p: PlayerState): void {
    this.addRemotePlayer(p);
    this.config.onNearbyUpdate([
      { id: p.id, nickname: p.nickname, distance: 1 }
    ]);
  }

  private addRemotePlayer(p: PlayerState): void {
    if (this.remotePlayers.has(p.id)) return;

    const px = p.x * TILE_SIZE + TILE_SIZE / 2;
    const py = p.y * TILE_SIZE + TILE_SIZE;
    const view = createCharacterView(this, px, py, p.appearance, p.nickname, false);

    this.remotePlayers.set(p.id, {
      id: p.id,
      nickname: p.nickname,
      appearance: p.appearance,
      px,
      py,
      tx: p.x,
      ty: p.y,
      facing: (p.facing as any) || 'down',
      view,
      isMoving: false,
    });
  }

  private removeRemotePlayer(id: string): void {
    const rp = this.remotePlayers.get(id);
    if (!rp) return;

    // Remove overlay element
    const pill = this.playerOverlayPills.get(rp.view);
    if (pill && pill.parentElement) {
      pill.parentElement.removeChild(pill);
      this.playerOverlayPills.delete(rp.view);
    }

    rp.view.container.destroy();
    this.remotePlayers.delete(id);
  }

  public setVirtualKey(dir: 'up' | 'down' | 'left' | 'right', pressed: boolean): void {
    this.virtualKeys[dir] = pressed;
  }

  override update(time: number, delta: number): void {
    this.handleInput(time);
    this.interpolateRemotePlayers(delta);
    this.checkExitDoorProximity();
    this.updateHtmlOverlay();
  }

  private handleInput(time: number): void {
    // Disable movement and shortcuts while user is typing in any input element
    if (isTypingElement()) {
      if (this.isMoving) {
        this.isMoving = false;
        updateCharacterAnimation(this.localView, false, this.localFacing);
      }
      return;
    }

    if (time < this.moveThrottle) return;

    let dx = 0;
    let dy = 0;

    const up    = this.cursors?.up?.isDown    || this.wasd?.up?.isDown    || this.virtualKeys.up;
    const down  = this.cursors?.down?.isDown  || this.wasd?.down?.isDown  || this.virtualKeys.down;
    const left  = this.cursors?.left?.isDown  || this.wasd?.left?.isDown  || this.virtualKeys.left;
    const right = this.cursors?.right?.isDown || this.wasd?.right?.isDown || this.virtualKeys.right;

    if (up)    { dy = -1; this.localFacing = 'up'; }
    else if (down)  { dy = 1;  this.localFacing = 'down'; }
    else if (left)  { dx = -1; this.localFacing = 'left'; }
    else if (right) { dx = 1;  this.localFacing = 'right'; }

    // Interact key (E) for exit door
    if (this.interactKey && Phaser.Input.Keyboard.JustDown(this.interactKey)) {
      if (this.isNearExit) {
        this.config.onLeave?.();
        return;
      }
    }

    if (dx !== 0 || dy !== 0) {
      const nx = this.localTileX + dx;
      const ny = this.localTileY + dy;

      if (canMoveTo(nx, ny)) {
        this.localTileX = nx;
        this.localTileY = ny;
        this.isMoving = true;
        this.moveThrottle = time + MOVE_INTERVAL_MS;

        const targetPx = nx * TILE_SIZE + TILE_SIZE / 2;
        const targetPy = ny * TILE_SIZE + TILE_SIZE;

        this.tweens.add({
          targets: this.localView.container,
          x: targetPx,
          y: targetPy,
          duration: MOVE_INTERVAL_MS,
          ease: 'Linear',
          onUpdate: () => {
            this.localView.container.setDepth(this.localView.container.y);
          },
        });

        emitMove({
          x: nx,
          y: ny,
          facing: this.localFacing as any,
          officeId: this.config.officeId,
        });
      }
    } else {
      this.isMoving = false;
    }

    updateCharacterAnimation(this.localView, this.isMoving, this.localFacing);
  }

  private interpolateRemotePlayers(delta: number): void {
    const t = Math.min(1, (INTERP_SPEED * delta) / 1000);

    for (const rp of this.remotePlayers.values()) {
      const targetPx = rp.tx * TILE_SIZE + TILE_SIZE / 2;
      const targetPy = rp.ty * TILE_SIZE + TILE_SIZE;

      const dist = Phaser.Math.Distance.Between(rp.px, rp.py, targetPx, targetPy);

      if (dist > 1) {
        rp.px = Phaser.Math.Linear(rp.px, targetPx, t);
        rp.py = Phaser.Math.Linear(rp.py, targetPy, t);
        rp.view.container.setPosition(rp.px, rp.py);
        rp.view.container.setDepth(rp.py);
        rp.isMoving = true;
      } else {
        rp.px = targetPx;
        rp.py = targetPy;
        rp.view.container.setPosition(rp.px, rp.py);
        rp.view.container.setDepth(rp.py);
        rp.isMoving = false;
      }

      updateCharacterAnimation(rp.view, rp.isMoving, rp.facing);
    }
  }

  private checkExitDoorProximity(): void {
    // Reception Exit Door is at x 6..7, y 26..27
    const atDoor = (this.localTileX === 6 || this.localTileX === 7) &&
                   (this.localTileY >= 25 && this.localTileY <= 27);
    this.isNearExit = atDoor;
  }

  /**
   * Synchronizes sharp HTML overlay nickname pills each frame.
   * Transforms world coordinates to screen coordinates:
   * screen = (world - camera.worldView) * zoom
   */
  private updateHtmlOverlay(): void {
    if (!this.htmlOverlayEl) return;

    const camera = this.cameras.main;
    const now = Date.now();

    // 1. Local Player Nickname Pill
    this.syncPillElement(this.localView, true);

    // 2. Remote Players Nickname Pills
    for (const rp of this.remotePlayers.values()) {
      this.syncPillElement(rp.view, false);
    }

    // 3. Speech Bubbles
    for (const [key, bubble] of this.speechBubbles.entries()) {
      if (now > bubble.expiresAt) {
        bubble.el.remove();
        this.speechBubbles.delete(key);
        continue;
      }

      let worldX = 0;
      let worldY = 0;
      const socket = getSocket();
      const myId = socket?.id;

      if (bubble.senderId === myId || bubble.senderId === 'local' || bubble.senderId === 'me') {
        worldX = this.localView.container.x;
        worldY = this.localView.container.y - 82;
      } else {
        const rp = this.remotePlayers.get(bubble.senderId);
        if (rp) {
          worldX = rp.view.container.x;
          worldY = rp.view.container.y - 82;
        } else {
          bubble.el.style.display = 'none';
          continue;
        }
      }

      const sx = (worldX - camera.worldView.x) * camera.zoom;
      const sy = (worldY - camera.worldView.y) * camera.zoom;

      if (sx < -150 || sx > this.scale.width + 150 || sy < -100 || sy > this.scale.height + 100) {
        bubble.el.style.display = 'none';
      } else {
        bubble.el.style.display = 'block';
        bubble.el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -100%)`;
      }
    }

    // 4. Exit Door Action Banner
    if (this.exitPromptEl) {
      if (this.isNearExit) {
        const exitWorldX = 6.5 * TILE_SIZE + TILE_SIZE / 2;
        const exitWorldY = 26 * TILE_SIZE;
        const sx = (exitWorldX - camera.worldView.x) * camera.zoom;
        const sy = (exitWorldY - camera.worldView.y) * camera.zoom;

        this.exitPromptEl.style.display = 'inline-flex';
        this.exitPromptEl.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -100%)`;
      } else {
        this.exitPromptEl.style.display = 'none';
      }
    }
  }

  private syncPillElement(view: CharacterView, isLocal: boolean): void {
    if (!this.htmlOverlayEl) return;

    let pill = this.playerOverlayPills.get(view);
    if (!pill) {
      pill = document.createElement('div');
      pill.className = `nickname-pill ${isLocal ? 'nickname-pill-local' : ''}`;
      pill.innerHTML = `
        <span class="nickname-label">${escapeHtml(view.nickname)}</span>
        ${isLocal ? '<span class="you-badge">you</span>' : ''}
      `;
      this.htmlOverlayEl.appendChild(pill);
      this.playerOverlayPills.set(view, pill);
    }

    // Speaking ring halo toggle
    const socket = getSocket();
    const isSpeaking = isLocal
      ? this.speakingPlayers.has('local') || (socket?.id ? this.speakingPlayers.has(socket.id) : false)
      : this.isRemoteSpeaking(view);

    pill.classList.toggle('speaking-ring', Boolean(isSpeaking));

    const camera = this.cameras.main;
    const worldX = view.container.x;
    const worldY = view.container.y - 58; // Position above character head

    const screenX = (worldX - camera.worldView.x) * camera.zoom;
    const screenY = (worldY - camera.worldView.y) * camera.zoom;

    // Hide if off screen
    if (
      screenX < -150 ||
      screenX > this.scale.width + 150 ||
      screenY < -100 ||
      screenY > this.scale.height + 100
    ) {
      pill.style.display = 'none';
    } else {
      pill.style.display = 'inline-flex';
      pill.style.transform = `translate3d(${Math.round(screenX)}px, ${Math.round(screenY)}px, 0) translate(-50%, -100%)`;
    }
  }

  public showSpeechBubble(senderId: string, text: string, durationMs: number = 4000): void {
    if (!this.htmlOverlayEl) return;

    const existing = this.speechBubbles.get(senderId);
    if (existing) {
      existing.el.remove();
    }

    const bubbleEl = document.createElement('div');
    bubbleEl.className = 'inworld-speech-bubble';
    bubbleEl.textContent = text; // Plain text only!
    this.htmlOverlayEl.appendChild(bubbleEl);

    this.speechBubbles.set(senderId, {
      el: bubbleEl,
      expiresAt: Date.now() + durationMs,
      senderId,
    });
  }

  public setPlayerSpeaking(playerId: string, isSpeaking: boolean): void {
    if (isSpeaking) {
      this.speakingPlayers.add(playerId);
    } else {
      this.speakingPlayers.delete(playerId);
    }
  }

  private isRemoteSpeaking(view: CharacterView): boolean {
    for (const [id, rp] of this.remotePlayers.entries()) {
      if (rp.view === view) {
        return this.speakingPlayers.has(id);
      }
    }
    return false;
  }

  // Public state accessors for Minimap and HUD
  public getLocalTileCoords(): { x: number; y: number } {
    return { x: this.localTileX, y: this.localTileY };
  }

  public getRemotePlayerCoords(): Array<{ id: string; x: number; y: number; nickname: string }> {
    const list: Array<{ id: string; x: number; y: number; nickname: string }> = [];
    for (const rp of this.remotePlayers.values()) {
      list.push({ id: rp.id, x: rp.tx, y: rp.ty, nickname: rp.nickname });
    }
    return list;
  }

  public getCurrentRoomName(): string {
    const x = this.localTileX;
    const y = this.localTileY;

    for (const r of ROOMS) {
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) {
        return r.label;
      }
    }
    return 'Office Hall';
  }

  public teleportTo(tileX: number, tileY: number, facing: 'left' | 'right' | 'up' | 'down' = 'down'): void {
    this.localTileX = tileX;
    this.localTileY = tileY;
    this.localFacing = facing;
    const px = tileX * TILE_SIZE + TILE_SIZE / 2;
    const py = tileY * TILE_SIZE + TILE_SIZE;
    this.localView.container.setPosition(px, py);
    this.localView.container.setDepth(py);
    this.cameras.main.pan(px, py, 0, 'Linear', true);
    updateCharacterAnimation(this.localView, false, facing);
    this.checkExitDoorProximity();
    this.updateHtmlOverlay();
  }

  shutdown(): void {
    if (this.htmlOverlayEl) {
      this.htmlOverlayEl.innerHTML = '';
    }
    this.playerOverlayPills.clear();
    const socket = getSocket();
    if (socket) {
      socket.off('office:state');
      socket.off('player:joined');
      socket.off('player:left');
      socket.off('player:moved');
      socket.off('office:count');
      socket.off('proximity:update');
      socket.off('office:deleted');
    }
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
