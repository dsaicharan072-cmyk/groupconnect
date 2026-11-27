// ============================================================
//  client/src/game/LobbyScene.ts
//  Private walkable hub with office door slots, changing room mirror,
//  notice board, and interactive triggers (32px Tiles & LPC Characters)
// ============================================================

import Phaser from 'phaser';
import {
  TILE_SIZE,
  LOBBY_COLS,
  LOBBY_ROWS,
  LOBBY_SPAWN,
  LOBBY_DOOR_SLOTS,
  LOBBY_COLLISION_GRID,
} from './lobbyMapData';
import { layoutDoors, type OfficeSummary, type PlacedDoor } from './lobbyLayout';
import { ASSET_PATHS } from './assets';
import {
  createCharacterView,
  updateCharacterAnimation,
  setCharacterAppearance,
  ensureLPCSheetTexture,
  type CharacterView,
} from './characterRenderer';
import type { Appearance } from '../shared/types';
import { getAllowedZoomSteps } from './OfficeScene';
import { isTypingElement } from '../utils/keyboard';

export interface LobbySceneConfig {
  nickname: string;
  appearance: Appearance;
  offices: OfficeSummary[];
  onEnterOffice: (officeId: string) => void;
  onOpenCustomizer: () => void;
  onCreateOffice: () => void;
  onJoinOffice: () => void;
  onOpenNoticeBoard: () => void;
  onPromptChange?: (prompt: string | null) => void;
}

const MOVE_INTERVAL_MS = 140;

export class LobbyScene extends Phaser.Scene {
  static readonly KEY = 'LobbyScene';

  private config!: LobbySceneConfig;
  private localTileX = LOBBY_SPAWN.x;
  private localTileY = LOBBY_SPAWN.y;
  private localFacing: 'left' | 'right' | 'up' | 'down' = 'down';
  private localView!: CharacterView;
  private isMoving = false;
  private moveThrottle = 0;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
  };
  private interactKey!: Phaser.Input.Keyboard.Key;
  private virtualKeys = { up: false, down: false, left: false, right: false };

  private placedDoors: PlacedDoor[] = [];
  private activeTrigger: { type: string; data?: any; prompt: string } | null = null;

  // HTML Overlay references
  private htmlOverlayEl: HTMLDivElement | null = null;
  private playerPillEl: HTMLDivElement | null = null;
  private doorNameplateEls: Map<number, HTMLDivElement> = new Map();
  private bannerPromptEl: HTMLDivElement | null = null;

  // Saved appearance for revert
  private savedAppearance!: Appearance;

  constructor() {
    super({ key: LobbyScene.KEY });
  }

  init(config: LobbySceneConfig): void {
    this.config = config;
    this.savedAppearance = { ...config.appearance };
    this.localTileX = LOBBY_SPAWN.x;
    this.localTileY = LOBBY_SPAWN.y;
  }

  preload(): void {
    this.load.tilemapTiledJSON('lobby', ASSET_PATHS.lobbyMap);
    this.load.image('rpg_tiles', ASSET_PATHS.rpgSheet);
    this.load.image('indoor_tiles', ASSET_PATHS.indoorSheet);
    this.load.image('custom_tiles', ASSET_PATHS.customSheet);

    ensureLPCSheetTexture(this, this.config.appearance).catch(() => {});
  }

  create(): void {
    // 1. Render Tiled map (32x32)
    const tilemap = this.make.tilemap({ key: 'lobby' });
    const rpgTiles = tilemap.addTilesetImage('roguelikeSheet_transparent', 'rpg_tiles', 32, 32, 0, 2);
    const indoorTiles = tilemap.addTilesetImage('roguelikeIndoor_transparent', 'indoor_tiles', 32, 32, 0, 2);
    const customTiles = tilemap.addTilesetImage('custom_tileset', 'custom_tiles', 32, 32, 0, 0);

    const tilesets = [rpgTiles, indoorTiles, customTiles].filter(Boolean) as Phaser.Tilemaps.Tileset[];

    const groundLayer = tilemap.createLayer('ground', tilesets, 0, 0);
    const wallsLayer = tilemap.createLayer('walls', tilesets, 0, 0);
    const decorBelowLayer = tilemap.createLayer('decor_below', tilesets, 0, 0);
    const furnitureLayer = tilemap.createLayer('furniture', tilesets, 0, 0);
    const decorAboveLayer = tilemap.createLayer('decor_above', tilesets, 0, 0);

    groundLayer?.setDepth(0);
    decorBelowLayer?.setDepth(1);
    wallsLayer?.setDepth(2);
    furnitureLayer?.setDepth(3);
    decorAboveLayer?.setDepth(4);

    // 2. Setup HTML overlay container
    this.setupHtmlOverlay();

    // 3. Setup Camera with 4-tile margin
    const margin = 4 * TILE_SIZE;
    const mapW = LOBBY_COLS * TILE_SIZE;
    const mapH = LOBBY_ROWS * TILE_SIZE;
    this.cameras.main.setBounds(-margin, -margin, mapW + margin * 2, mapH + margin * 2);

    const allowed = getAllowedZoomSteps();
    const defaultZoom = window.innerWidth >= 1280 ? 1 : allowed[0];
    this.cameras.main.setZoom(defaultZoom);

    // 4. Create Local Player (at spawn in central runner)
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

    // 6. Layout Doors
    this.renderDoorSlots(this.config.offices);

    // Expose for QA automation
    (window as any).__lobbyScene = this;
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

    // Local player nickname pill
    this.playerPillEl = document.createElement('div');
    this.playerPillEl.className = 'nickname-pill nickname-pill-local';
    this.playerPillEl.innerHTML = `
      <span class="nickname-label">${escapeHtml(this.config.nickname)}</span>
      <span class="you-badge">you</span>
    `;
    this.htmlOverlayEl.appendChild(this.playerPillEl);

    // Floating action banner
    this.bannerPromptEl = document.createElement('div');
    this.bannerPromptEl.className = 'inworld-action-banner';
    this.bannerPromptEl.style.display = 'none';
    this.htmlOverlayEl.appendChild(this.bannerPromptEl);
  }

  public renderDoorSlots(offices: OfficeSummary[]): void {
    // Clear old door HTML nameplates
    for (const el of this.doorNameplateEls.values()) {
      if (el.parentElement) el.parentElement.removeChild(el);
    }
    this.doorNameplateEls.clear();

    const layoutResult = layoutDoors(offices, LOBBY_DOOR_SLOTS);
    this.placedDoors = layoutResult.placedDoors;

    if (!this.htmlOverlayEl) return;

    // Create crisp HTML nameplate for each placed door
    for (const placed of this.placedDoors) {
      const nameplate = document.createElement('div');
      nameplate.className = 'lobby-door-nameplate';
      nameplate.innerHTML = `
        <span class="lobby-door-title">${escapeHtml(placed.office.name)}</span>
        <span class="lobby-door-status">🚪 Enter • Press E</span>
      `;
      this.htmlOverlayEl.appendChild(nameplate);
      this.doorNameplateEls.set(placed.slotIndex, nameplate);
    }
  }

  public setVirtualKey(dir: 'up' | 'down' | 'left' | 'right', pressed: boolean): void {
    this.virtualKeys[dir] = pressed;
  }

  override update(time: number): void {
    this.handleInput(time);
    this.checkTriggers();
    this.updateHtmlOverlay();
  }

  private handleInput(time: number): void {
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

    // E key interaction
    if (this.interactKey && Phaser.Input.Keyboard.JustDown(this.interactKey)) {
      if (this.activeTrigger) {
        this.executeTrigger(this.activeTrigger);
        return;
      }
    }

    if (dx !== 0 || dy !== 0) {
      const nx = this.localTileX + dx;
      const ny = this.localTileY + dy;

      if (this.canMoveToTile(nx, ny)) {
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
      }
    } else {
      this.isMoving = false;
    }

    updateCharacterAnimation(this.localView, this.isMoving, this.localFacing);
  }

  private canMoveToTile(x: number, y: number): boolean {
    if (x < 0 || x >= LOBBY_COLS || y < 0 || y >= LOBBY_ROWS) return false;
    return LOBBY_COLLISION_GRID[y * LOBBY_COLS + x] === 0;
  }

  private checkTriggers(): void {
    const x = this.localTileX;
    const y = this.localTileY;

    // 1. Changing Room Mirror (at x 30..32, y 2..4)
    if (x >= 29 && x <= 33 && y >= 2 && y <= 5) {
      this.activeTrigger = {
        type: 'customizer',
        prompt: 'Press E to open Wardrobe',
      };
      return;
    }

    // 2. Notice Board (at x 2, y 10)
    if (x >= 1 && x <= 3 && y >= 9 && y <= 11) {
      this.activeTrigger = {
        type: 'notice_board',
        prompt: 'Press E to view Notice Board',
      };
      return;
    }

    // 3. Create Office Door (at x 13, y 1..2)
    if (x >= 12 && x <= 14 && y <= 3) {
      this.activeTrigger = {
        type: 'create_office',
        prompt: 'Press E to Create New Office',
      };
      return;
    }

    // 4. Join Office Door (at x 16, y 1..2)
    if (x >= 15 && x <= 17 && y <= 3) {
      this.activeTrigger = {
        type: 'join_office',
        prompt: 'Press E to Join with Invite Code',
      };
      return;
    }

    // 5. Office Door Slots
    for (const placed of this.placedDoors) {
      const dist = Math.abs(x - placed.x) + Math.abs(y - placed.y);
      if (dist <= 1 || (x === placed.x && (y === placed.y || y === placed.y + 1))) {
        this.activeTrigger = {
          type: 'enter_office',
          data: placed.office.id,
          prompt: `Press E to enter ${placed.office.name}`,
        };
        return;
      }
    }

    this.activeTrigger = null;
  }

  private executeTrigger(trigger: { type: string; data?: any }): void {
    switch (trigger.type) {
      case 'enter_office':
        this.config.onEnterOffice(trigger.data);
        break;
      case 'customizer':
        this.config.onOpenCustomizer();
        break;
      case 'notice_board':
        this.config.onOpenNoticeBoard();
        break;
      case 'create_office':
        this.config.onCreateOffice();
        break;
      case 'join_office':
        this.config.onJoinOffice();
        break;
    }
  }

  /**
   * Synchronizes sharp HTML overlay elements each frame.
   */
  private updateHtmlOverlay(): void {
    if (!this.htmlOverlayEl) return;

    const camera = this.cameras.main;

    // 1. Sync Local Player Pill
    if (this.playerPillEl) {
      const worldX = this.localView.container.x;
      const worldY = this.localView.container.y - 58;

      const screenX = (worldX - camera.worldView.x) * camera.zoom;
      const screenY = (worldY - camera.worldView.y) * camera.zoom;

      if (
        screenX < -150 ||
        screenX > this.scale.width + 150 ||
        screenY < -100 ||
        screenY > this.scale.height + 100
      ) {
        this.playerPillEl.style.display = 'none';
      } else {
        this.playerPillEl.style.display = 'inline-flex';
        this.playerPillEl.style.transform = `translate3d(${Math.round(screenX)}px, ${Math.round(screenY)}px, 0) translate(-50%, -100%)`;
      }
    }

    // 2. Sync Door Nameplates
    for (const placed of this.placedDoors) {
      const nameplate = this.doorNameplateEls.get(placed.slotIndex);
      if (nameplate) {
        const doorWorldX = placed.x * TILE_SIZE + TILE_SIZE / 2;
        const doorWorldY = placed.y * TILE_SIZE - 6;

        const screenX = (doorWorldX - camera.worldView.x) * camera.zoom;
        const screenY = (doorWorldY - camera.worldView.y) * camera.zoom;

        if (
          screenX < -200 ||
          screenX > this.scale.width + 200 ||
          screenY < -100 ||
          screenY > this.scale.height + 100
        ) {
          nameplate.style.display = 'none';
        } else {
          nameplate.style.display = 'flex';
          nameplate.style.transform = `translate3d(${Math.round(screenX)}px, ${Math.round(screenY)}px, 0) translate(-50%, -100%)`;
        }
      }
    }

    // 3. Floating Action Banner
    if (this.bannerPromptEl) {
      if (this.activeTrigger) {
        const bannerWorldX = this.localView.container.x;
        const bannerWorldY = this.localView.container.y - 84;

        const screenX = (bannerWorldX - camera.worldView.x) * camera.zoom;
        const screenY = (bannerWorldY - camera.worldView.y) * camera.zoom;

        this.bannerPromptEl.textContent = this.activeTrigger.prompt;
        this.bannerPromptEl.style.display = 'inline-flex';
        this.bannerPromptEl.style.transform = `translate3d(${Math.round(screenX)}px, ${Math.round(screenY)}px, 0) translate(-50%, -100%)`;
      } else {
        this.bannerPromptEl.style.display = 'none';
      }
    }
  }

  /**
   * Live preview of an outfit on the player's character standing at the mirror.
   */
  public async previewOutfit(outfitId: string): Promise<void> {
    const previewAppearance: Appearance = {
      ...this.config.appearance,
      outfit: outfitId,
    };
    await setCharacterAppearance(this, this.localView, previewAppearance);
  }

  /**
   * Reverts outfit on player character back to saved profile.
   */
  public async revertOutfit(): Promise<void> {
    await setCharacterAppearance(this, this.localView, this.savedAppearance);
  }

  /**
   * Saves and locks new outfit into current scene appearance.
   */
  public saveOutfit(newAppearance: Appearance): void {
    this.savedAppearance = { ...newAppearance };
    this.config.appearance = { ...newAppearance };
  }

  public updateAppearance(newAppearance: Appearance): void {
    this.config.appearance = newAppearance;
    this.savedAppearance = { ...newAppearance };
    setCharacterAppearance(this, this.localView, newAppearance);
  }

  public moveToTile(tileX: number, tileY: number, facing: 'left' | 'right' | 'up' | 'down' = 'down'): void {
    this.localTileX = tileX;
    this.localTileY = tileY;
    this.localFacing = facing;
    const px = tileX * TILE_SIZE + TILE_SIZE / 2;
    const py = tileY * TILE_SIZE + TILE_SIZE;
    this.localView.container.setPosition(px, py);
    this.localView.container.setDepth(py);
    this.cameras.main.pan(px, py, 0, 'Linear', true);
    updateCharacterAnimation(this.localView, false, facing);
    this.checkTriggers();
  }

  public triggerActiveInteraction(): void {
    if (this.activeTrigger) {
      this.executeTrigger(this.activeTrigger);
    }
  }

  public openWardrobeView(): void {
    this.cameras.main.setFollowOffset(-120, 0);
  }

  public closeWardrobeView(): void {
    this.cameras.main.setFollowOffset(0, 0);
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
