// ============================================================
//  client/src/game/collision.ts
//  Collision utilities based on the Tiled collision grid
// ============================================================

import { MAP_COLS, MAP_ROWS, COLLISION_GRID } from './mapData';

/**
 * Check if a tile coordinate is within map bounds.
 */
export function inBounds(tileX: number, tileY: number): boolean {
  return tileX >= 0 && tileX < MAP_COLS && tileY >= 0 && tileY < MAP_ROWS;
}

/**
 * Returns true if the tile at (tileX, tileY) blocks movement.
 * Out-of-bounds tiles are always solid.
 */
export function isSolid(tileX: number, tileY: number): boolean {
  if (!inBounds(tileX, tileY)) return true;
  return COLLISION_GRID[tileY * MAP_COLS + tileX] === 1;
}

/**
 * Returns whether a player can move to the requested tile.
 */
export function canMoveTo(tileX: number, tileY: number): boolean {
  return !isSolid(tileX, tileY);
}
