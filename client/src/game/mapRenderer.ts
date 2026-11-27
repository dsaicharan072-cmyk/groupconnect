// ============================================================
//  client/src/game/mapRenderer.ts
//  Renders the office world from Tiled JSON (client/public/maps/office.json)
//  using upscaled Kenney 32x32 tilesets.
// ============================================================

import Phaser from 'phaser';

export interface RenderedMap {
  tilemap: Phaser.Tilemaps.Tilemap;
  groundLayer: Phaser.Tilemaps.TilemapLayer | null;
  wallsLayer: Phaser.Tilemaps.TilemapLayer | null;
  decorBelowLayer: Phaser.Tilemaps.TilemapLayer | null;
  furnitureLayer: Phaser.Tilemaps.TilemapLayer | null;
  decorAboveLayer: Phaser.Tilemaps.TilemapLayer | null;
  widthInPixels: number;
  heightInPixels: number;
}

/**
 * Creates and renders the Tiled JSON map layers in the scene.
 */
export function renderTilemap(scene: Phaser.Scene): RenderedMap {
  const tilemap = scene.make.tilemap({ key: 'office' });

  // Add the 3 tilesets matching the names in client/public/maps/office.json (32x32)
  const rpgTiles = tilemap.addTilesetImage('roguelikeSheet_transparent', 'rpg_tiles', 32, 32, 0, 2);
  const indoorTiles = tilemap.addTilesetImage('roguelikeIndoor_transparent', 'indoor_tiles', 32, 32, 0, 2);
  const customTiles = tilemap.addTilesetImage('custom_tileset', 'custom_tiles', 32, 32, 0, 0);

  const tilesets = [rpgTiles, indoorTiles, customTiles].filter(Boolean) as Phaser.Tilemaps.Tileset[];

  // Create layers with appropriate depths
  // Base layers stay below characters (characters use depth = container.y, which starts at ~64px)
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

  return {
    tilemap,
    groundLayer,
    wallsLayer,
    decorBelowLayer,
    furnitureLayer,
    decorAboveLayer,
    widthInPixels: tilemap.widthInPixels,
    heightInPixels: tilemap.heightInPixels,
  };
}
