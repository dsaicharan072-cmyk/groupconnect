import { inBounds, isSolid, canMoveTo } from '../game/collision';
import { MAP_COLS, MAP_ROWS, SPAWN_POINT } from '../game/mapData';

describe('Map Collision Tests', () => {
  test('inBounds returns true for valid coordinates', () => {
    expect(inBounds(0, 0)).toBe(true);
    expect(inBounds(MAP_COLS - 1, MAP_ROWS - 1)).toBe(true);
    expect(inBounds(SPAWN_POINT.x, SPAWN_POINT.y)).toBe(true);
  });

  test('inBounds returns false for out-of-bounds coordinates', () => {
    expect(inBounds(-1, 0)).toBe(false);
    expect(inBounds(0, -1)).toBe(false);
    expect(inBounds(MAP_COLS, 10)).toBe(false);
    expect(inBounds(10, MAP_ROWS)).toBe(false);
  });

  test('spawn point is walkable', () => {
    expect(canMoveTo(SPAWN_POINT.x, SPAWN_POINT.y)).toBe(true);
    expect(isSolid(SPAWN_POINT.x, SPAWN_POINT.y)).toBe(false);
  });

  test('outer boundary walls are solid', () => {
    expect(isSolid(0, 0)).toBe(true);
    expect(isSolid(0, 15)).toBe(true);
    expect(isSolid(MAP_COLS - 1, 15)).toBe(true);
    expect(isSolid(20, 0)).toBe(true);
    expect(isSolid(20, MAP_ROWS - 1)).toBe(true);
  });

  test('doorways are walkable', () => {
    // Cabin 1 south doorway at x: 3, y: 8
    expect(canMoveTo(3, 8)).toBe(true);
    // Conference room south doorway at x: 29, y: 8
    expect(canMoveTo(29, 8)).toBe(true);
    // Meeting room south doorway at x: 39, y: 8
    expect(canMoveTo(39, 8)).toBe(true);
    // Reception workspace opening at x: 6, y: 20
    expect(canMoveTo(6, 20)).toBe(true);
  });

  test('out-of-bounds moves are blocked', () => {
    expect(canMoveTo(-5, 5)).toBe(false);
    expect(canMoveTo(MAP_COLS + 2, 10)).toBe(false);
  });
});
