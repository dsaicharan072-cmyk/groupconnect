// ============================================================
//  server/src/game/collision.ts
//  Collision utilities based on the shared Tiled collision grid
// ============================================================

import { MAP_COLS, MAP_ROWS, COLLISION_GRID } from './mapData';

export function inBounds(tileX: number, tileY: number): boolean {
  return tileX >= 0 && tileX < MAP_COLS && tileY >= 0 && tileY < MAP_ROWS;
}

export function isSolid(tileX: number, tileY: number): boolean {
  if (!inBounds(tileX, tileY)) return true;
  return COLLISION_GRID[tileY * MAP_COLS + tileX] === 1;
}

export function canMoveTo(tileX: number, tileY: number): boolean {
  return !isSolid(tileX, tileY);
}
