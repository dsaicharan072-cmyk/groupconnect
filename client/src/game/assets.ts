// ============================================================
//  client/src/game/assets.ts
//  Central Asset Manifest for GroupConnect (32px Tiles & LPC Avatars)
// ============================================================

import type { Appearance } from '../shared/types';
import { DEFAULT_LPC_APPEARANCE, sanitizeAppearance as sanitizeLPC } from './lpcManifest';
import { getAssetUrl } from '../utils/paths';

export const TILE_SIZE = 32; // 32x32 upscaled tile format

// Spritesheet Paths
export const ASSET_PATHS = {
  // Kenney 32x32 scaled sheets
  rpgSheet: getAssetUrl('assets/kenney/rpg/Spritesheet/roguelikeSheet_transparent_32.png'),
  indoorSheet: getAssetUrl('assets/kenney/indoors/Tilesheets/roguelikeIndoor_transparent_32.png'),
  customSheet: getAssetUrl('assets/custom/custom_tileset_32.png'),
  outdoorTiles: getAssetUrl('assets/outdoor/outdoor_tileset_32.png'),
  outdoorAsphalt: getAssetUrl('assets/outdoor/asphalt_32.png'),
  outdoorParkingLine: getAssetUrl('assets/outdoor/parking_line_32.png'),
  outdoorCarRed: getAssetUrl('assets/outdoor/car_red_32.png'),
  outdoorCarBlue: getAssetUrl('assets/outdoor/car_blue_32.png'),
  outdoorCarSilver: getAssetUrl('assets/outdoor/car_silver_32.png'),
  outdoorCarYellow: getAssetUrl('assets/outdoor/car_yellow_32.png'),
  outdoorTreePlanter: getAssetUrl('assets/outdoor/tree_planter_32.png'),
  outdoorBench: getAssetUrl('assets/outdoor/bench_wood_32.png'),
  outdoorFlowerBed: getAssetUrl('assets/outdoor/flower_bed_32.png'),
  outdoorStonePath: getAssetUrl('assets/outdoor/stone_path_32.png'),
  outdoorFountain: getAssetUrl('assets/outdoor/fountain_32.png'),
  outdoorWater1: getAssetUrl('assets/outdoor/water_canal_1_32.png'),
  outdoorWater2: getAssetUrl('assets/outdoor/water_canal_2_32.png'),
  outdoorBridge: getAssetUrl('assets/outdoor/bridge_stone_32.png'),

  // Tiled map paths
  officeMap: getAssetUrl('maps/office.json'),
  lobbyMap: getAssetUrl('maps/lobby.json'),
} as const;

export const DEFAULT_APPEARANCE: Appearance = DEFAULT_LPC_APPEARANCE;

export function sanitizeAppearance(raw: unknown): Appearance {
  return sanitizeLPC(raw);
}
