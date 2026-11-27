// ============================================================
//  client/src/game/assets.ts
//  Central Asset Manifest for GroupConnect (32px Tiles & LPC Avatars)
// ============================================================

import type { Appearance } from '../shared/types';
import { DEFAULT_LPC_APPEARANCE, sanitizeAppearance as sanitizeLPC } from './lpcManifest';

export const TILE_SIZE = 32; // 32x32 upscaled tile format

// Spritesheet Paths
export const ASSET_PATHS = {
  // Kenney 32x32 scaled sheets
  rpgSheet: '/assets/kenney/rpg/Spritesheet/roguelikeSheet_transparent_32.png',
  indoorSheet: '/assets/kenney/indoors/Tilesheets/roguelikeIndoor_transparent_32.png',
  customSheet: '/assets/custom/custom_tileset_32.png',
  outdoorTiles: '/assets/outdoor/outdoor_tileset_32.png',
  outdoorAsphalt: '/assets/outdoor/asphalt_32.png',
  outdoorParkingLine: '/assets/outdoor/parking_line_32.png',
  outdoorCarRed: '/assets/outdoor/car_red_32.png',
  outdoorCarBlue: '/assets/outdoor/car_blue_32.png',
  outdoorCarSilver: '/assets/outdoor/car_silver_32.png',
  outdoorCarYellow: '/assets/outdoor/car_yellow_32.png',
  outdoorTreePlanter: '/assets/outdoor/tree_planter_32.png',
  outdoorBench: '/assets/outdoor/bench_wood_32.png',
  outdoorFlowerBed: '/assets/outdoor/flower_bed_32.png',
  outdoorStonePath: '/assets/outdoor/stone_path_32.png',
  outdoorFountain: '/assets/outdoor/fountain_32.png',
  outdoorWater1: '/assets/outdoor/water_canal_1_32.png',
  outdoorWater2: '/assets/outdoor/water_canal_2_32.png',
  outdoorBridge: '/assets/outdoor/bridge_stone_32.png',

  // Tiled map paths
  officeMap: '/maps/office.json',
  lobbyMap: '/maps/lobby.json',
} as const;

export const DEFAULT_APPEARANCE: Appearance = DEFAULT_LPC_APPEARANCE;

export function sanitizeAppearance(raw: unknown): Appearance {
  return sanitizeLPC(raw);
}
