// ============================================================
//  client/src/game/characterRenderer.ts
//  Layered LPC Character Compositing & Animation Renderer
//  Universal LPC Spritesheets (CC0, CC-BY, OGA-BY)
// ============================================================

import Phaser from 'phaser';
import type { Appearance } from '../shared/types';
import { sanitizeAppearance } from './lpcManifest';
import { getAssetUrl } from '../utils/paths';
import { getAssetUrl } from '../utils/paths';

export interface CharacterView {
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  localRing?: Phaser.GameObjects.Ellipse;
  facing: 'left' | 'right' | 'up' | 'down';
  isMoving: boolean;
  textureKey: string;
  appearance: Appearance;
  isLocal: boolean;
  nickname: string;
}

// In-memory HTMLImageElement cache for layer PNGs
const layerImageCache = new Map<string, HTMLImageElement>();

export function loadLayerImage(url: string): Promise<HTMLImageElement> {
  const cached = layerImageCache.get(url);
  if (cached && cached.complete) return Promise.resolve(cached);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      layerImageCache.set(url, img);
      resolve(img);
    };
    img.onerror = () => {
      console.warn(`[LPC Compositor] Failed to load layer: ${url}`);
      reject(new Error(`Failed to load ${url}`));
    };
    img.src = url;
  });
}

export function getLPCSheetKey(appearance: Appearance): string {
  const app = sanitizeAppearance(appearance);
  return `lpc_${app.body}_${app.skin}_${app.hair}_${app.hairColor}_${app.outfit}`;
}

/**
 * Composites the 3 layers (body + outfit + hair) onto an offscreen canvas
 * and registers the resulting 64x64 spritesheet in Phaser's TextureManager.
 */
export async function ensureLPCSheetTexture(
  scene: Phaser.Scene,
  appearance: Appearance
): Promise<string> {
  const app = sanitizeAppearance(appearance);
  const textureKey = getLPCSheetKey(app);

  if (!scene || !scene.textures || !scene.sys?.game?.renderer) {
    return 'fallback_lpc';
  }

  if (scene.textures.exists(textureKey)) {
    return textureKey;
  }

  const bodyUrl = getAssetUrl(`assets/lpc/body_${app.body}_${app.skin}.png`);
  const outfitUrl = getAssetUrl(`assets/lpc/outfit_${app.outfit}_${app.body}.png`);
  const hairUrl = getAssetUrl(`assets/lpc/hair_${app.hair}_${app.hairColor}.png`);

  try {
    const [bodyImg, outfitImg, hairImg] = await Promise.all([
      loadLayerImage(bodyUrl),
      loadLayerImage(outfitUrl),
      loadLayerImage(hairUrl),
    ]);

    // Canvas size for LPC walk animation (9 frames x 4 rows of 64x64)
    const canvas = document.createElement('canvas');
    canvas.width = 576;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    // Draw in strict layer order: body -> outfit -> hair
    ctx.drawImage(bodyImg, 0, 0);
    ctx.drawImage(outfitImg, 0, 0);
    ctx.drawImage(hairImg, 0, 0);

    // Register as spritesheet in Phaser
    if (!scene || !scene.textures || !scene.sys?.game?.renderer) {
      return 'fallback_lpc';
    }

    if (!scene.textures.exists(textureKey)) {
      scene.textures.addCanvas(textureKey, canvas);
      const texture = scene.textures.get(textureKey);

      // Slice into 64x64 frames
      const cols = 9;
      const rows = 4;
      let frameIndex = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          texture.add(frameIndex, 0, c * 64, r * 64, 64, 64);
          frameIndex++;
        }
      }
    }

    // Register animations on scene.anims if not yet created
    registerLPCAnimations(scene, textureKey);
    return textureKey;
  } catch (err) {
    console.error('[LPC Compositor] Texture generation error:', err);
    return 'fallback_lpc';
  }
}

function registerLPCAnimations(scene: Phaser.Scene, textureKey: string): void {
  // Row 0 = Up (frames 0..8)
  const animUp = `${textureKey}_walk_up`;
  if (!scene.anims.exists(animUp)) {
    scene.anims.create({
      key: animUp,
      frames: scene.anims.generateFrameNumbers(textureKey, { start: 0, end: 8 }),
      frameRate: 10,
      repeat: -1,
    });
  }

  // Row 1 = Left (frames 9..17)
  const animLeft = `${textureKey}_walk_left`;
  if (!scene.anims.exists(animLeft)) {
    scene.anims.create({
      key: animLeft,
      frames: scene.anims.generateFrameNumbers(textureKey, { start: 9, end: 17 }),
      frameRate: 10,
      repeat: -1,
    });
  }

  // Row 2 = Down (frames 18..26)
  const animDown = `${textureKey}_walk_down`;
  if (!scene.anims.exists(animDown)) {
    scene.anims.create({
      key: animDown,
      frames: scene.anims.generateFrameNumbers(textureKey, { start: 18, end: 26 }),
      frameRate: 10,
      repeat: -1,
    });
  }

  // Row 3 = Right (frames 27..35)
  const animRight = `${textureKey}_walk_right`;
  if (!scene.anims.exists(animRight)) {
    scene.anims.create({
      key: animRight,
      frames: scene.anims.generateFrameNumbers(textureKey, { start: 27, end: 35 }),
      frameRate: 10,
      repeat: -1,
    });
  }
}

/**
 * Creates a complete character visual object inside a Phaser container.
 */
export function createCharacterView(
  scene: Phaser.Scene,
  x: number,
  y: number,
  appearance: Appearance,
  nickname: string,
  isLocal: boolean = false
): CharacterView {
  const container = scene.add.container(x, y);

  // 1. Soft drop-shadow under feet
  const shadow = scene.add.ellipse(0, -2, 22, 9, 0x070913, 0.45);
  container.add(shadow);

  // 2. Soft glowing ring under local player's feet
  let localRing: Phaser.GameObjects.Ellipse | undefined;
  if (isLocal) {
    localRing = scene.add.ellipse(0, -2, 30, 14);
    localRing.setStrokeStyle(2, 0x38bdf8, 0.9);
    localRing.setFillStyle(0x38bdf8, 0.2);
    container.add(localRing);

    // Subtle gentle pulse
    scene.tweens.add({
      targets: localRing,
      scaleX: 1.15,
      scaleY: 1.15,
      alpha: 0.6,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // 3. LPC Sprite (64x64, feet at y ≈ 60)
  const initialKey = getLPCSheetKey(appearance);
  const sprite = scene.add.sprite(0, 0, scene.textures.exists(initialKey) ? initialKey : '__DEFAULT');
  // Origin at character feet bottom-center
  sprite.setOrigin(0.5, 0.9375);
  if (scene.textures.exists(initialKey)) {
    sprite.setFrame(18); // Default front-facing idle
  }
  container.add(sprite);

  // Ensure texture is loaded/composited asynchronously if not already cached
  ensureLPCSheetTexture(scene, appearance).then((texKey) => {
    if (sprite.active) {
      sprite.setTexture(texKey);
      sprite.setFrame(18);
    }
  });

  // Depth sorted by feet Y
  container.setDepth(y);

  return {
    container,
    sprite,
    shadow,
    localRing,
    facing: 'down',
    isMoving: false,
    textureKey: initialKey,
    appearance,
    isLocal,
    nickname,
  };
}

/**
 * Updates character animation and directional facing.
 */
export function updateCharacterAnimation(
  view: CharacterView,
  isMoving: boolean,
  dir: 'left' | 'right' | 'up' | 'down'
): void {
  view.isMoving = isMoving;
  view.facing = dir;

  const key = view.textureKey;

  if (isMoving) {
    const animName = `${key}_walk_${dir}`;
    if (view.sprite.anims.currentAnim?.key !== animName) {
      view.sprite.play(animName, true);
    }
  } else {
    // Stop walking animation and set direction idle frame
    view.sprite.stop();
    let idleFrame = 18; // Down
    if (dir === 'up') idleFrame = 0;
    else if (dir === 'left') idleFrame = 9;
    else if (dir === 'right') idleFrame = 27;

    view.sprite.setFrame(idleFrame);
  }
}

/**
 * Updates character appearance texture live (used by wardrobe mirror preview).
 */
export async function setCharacterAppearance(
  scene: Phaser.Scene,
  view: CharacterView,
  newAppearance: Appearance
): Promise<void> {
  view.appearance = newAppearance;
  const texKey = await ensureLPCSheetTexture(scene, newAppearance);
  view.textureKey = texKey;
  if (view.sprite.active) {
    view.sprite.setTexture(texKey);
    let idleFrame = 18;
    if (view.facing === 'up') idleFrame = 0;
    else if (view.facing === 'left') idleFrame = 9;
    else if (view.facing === 'right') idleFrame = 27;
    view.sprite.setFrame(idleFrame);
  }
}
