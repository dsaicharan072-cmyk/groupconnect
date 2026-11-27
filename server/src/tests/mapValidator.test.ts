// ============================================================
//  server/src/tests/mapValidator.test.ts
//  Unit tests validating Tiled maps via BFS flood fill
//  Ensures spawns are walkable, every room has required furniture count,
//  and every door and room is reachable from spawn.
// ============================================================

import fs from 'fs';
import path from 'path';

interface TiledMap {
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  layers: Array<{
    name: string;
    type: string;
    data?: number[];
    objects?: Array<{
      name: string;
      type: string;
      x: number;
      y: number;
      width: number;
      height: number;
      properties?: Array<{ name: string; type?: string; value: any }>;
    }>;
  }>;
}

function floodFillReachable(
  cols: number,
  rows: number,
  collision: number[],
  startX: number,
  startY: number
): Set<string> {
  const reachable = new Set<string>();
  const queue: Array<[number, number]> = [];

  const startIdx = startY * cols + startX;
  if (collision[startIdx] === 1) {
    return reachable; // spawn itself is blocked
  }

  queue.push([startX, startY]);
  reachable.add(`${startX},${startY}`);

  const directions = [
    [0, -1], // up
    [0, 1],  // down
    [-1, 0], // left
    [1, 0],  // right
  ];

  while (queue.length > 0) {
    const [cx, cy] = queue.shift()!;

    for (const [dx, dy] of directions) {
      const nx = cx + dx;
      const ny = cy + dy;

      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) {
        const key = `${nx},${ny}`;
        const nIdx = ny * cols + nx;

        if (!reachable.has(key) && collision[nIdx] === 0) {
          reachable.add(key);
          queue.push([nx, ny]);
        }
      }
    }
  }

  return reachable;
}

describe('Tiled Map Reachability & Structure Validator (Prompt 3)', () => {
  const mapsDir = path.resolve(__dirname, '../../../client/public/maps');

  it('validates office.json: dimensions 44x28, tilewidth 32, spawn is walkable', () => {
    const officePath = path.join(mapsDir, 'office.json');
    expect(fs.existsSync(officePath)).toBe(true);

    const map: TiledMap = JSON.parse(fs.readFileSync(officePath, 'utf8'));
    expect(map.width).toBe(44);
    expect(map.height).toBe(28);
    expect(map.tilewidth).toBe(32);
    expect(map.tileheight).toBe(32);

    const collisionLayer = map.layers.find((l) => l.name === 'collision');
    const spawnsLayer = map.layers.find((l) => l.name === 'spawns');

    expect(collisionLayer).toBeDefined();
    expect(spawnsLayer).toBeDefined();

    const spawnObj = spawnsLayer!.objects![0];
    const spawnX = Math.floor(spawnObj.x / map.tilewidth);
    const spawnY = Math.floor(spawnObj.y / map.tileheight);

    // Spawn must not be blocked
    const spawnIdx = spawnY * map.width + spawnX;
    expect(collisionLayer!.data![spawnIdx]).toBe(0);
    expect(spawnX).toBe(7);
    expect(spawnY).toBe(24);
  });

  it('validates office.json: flood-fill reaches all rooms and doors', () => {
    const officePath = path.join(mapsDir, 'office.json');
    const map: TiledMap = JSON.parse(fs.readFileSync(officePath, 'utf8'));
    const collisionLayer = map.layers.find((l) => l.name === 'collision')!;
    const spawnsLayer = map.layers.find((l) => l.name === 'spawns')!;
    const doorsLayer = map.layers.find((l) => l.name === 'doors');
    const zonesLayer = map.layers.find((l) => l.name === 'zones')!;

    const spawnObj = spawnsLayer.objects![0];
    const spawnX = Math.floor(spawnObj.x / map.tilewidth);
    const spawnY = Math.floor(spawnObj.y / map.tileheight);

    const reachable = floodFillReachable(
      map.width,
      map.height,
      collisionLayer.data!,
      spawnX,
      spawnY
    );

    // Large walkable area reachable
    expect(reachable.size).toBeGreaterThan(400);

    // Every defined room zone must have reachable tiles inside it
    expect(zonesLayer.objects!.length).toBe(10);
    for (const zone of zonesLayer.objects!) {
      const zx = Math.floor(zone.x / map.tilewidth);
      const zy = Math.floor(zone.y / map.tileheight);
      const zw = Math.floor(zone.width / map.tilewidth);
      const zh = Math.floor(zone.height / map.tileheight);

      let roomHasReachableTile = false;
      for (let x = zx; x < zx + zw; x++) {
        for (let y = zy; y < zy + zh; y++) {
          if (reachable.has(`${x},${y}`)) {
            roomHasReachableTile = true;
            break;
          }
        }
        if (roomHasReachableTile) break;
      }
      expect(roomHasReachableTile).toBe(true);
    }

    // Every door is reachable
    if (doorsLayer && doorsLayer.objects) {
      for (const door of doorsLayer.objects) {
        const doorTileX = Math.floor(door.x / map.tilewidth);
        const doorTileY = Math.floor(door.y / map.tileheight);

        const isDoorReachable =
          reachable.has(`${doorTileX},${doorTileY}`) ||
          reachable.has(`${doorTileX + 1},${doorTileY}`) ||
          reachable.has(`${doorTileX},${doorTileY - 1}`) ||
          reachable.has(`${doorTileX},${doorTileY + 1}`);

        expect(isDoorReachable).toBe(true);
      }
    }
  });

  it('validates office.json: each room exists with required furniture count', () => {
    const officePath = path.join(mapsDir, 'office.json');
    const map: TiledMap = JSON.parse(fs.readFileSync(officePath, 'utf8'));
    const furnitureLayer = map.layers.find((l) => l.name === 'furniture')!;
    const fData = furnitureLayer.data!;
    const cols = map.width;

    const countFurnitureInArea = (x1: number, y1: number, x2: number, y2: number) => {
      let count = 0;
      for (let y = y1; y <= y2; y++) {
        for (let x = x1; x <= x2; x++) {
          if (fData[y * cols + x] > 0) count++;
        }
      }
      return count;
    };

    // 1. Four cabins (y 1..7): each has desk, executive chair, visitor chairs, bookshelf, plant
    // Cabin 1 (x 1..5)
    expect(countFurnitureInArea(1, 1, 5, 7)).toBeGreaterThanOrEqual(5);
    // Cabin 2 (x 7..11)
    expect(countFurnitureInArea(7, 1, 11, 7)).toBeGreaterThanOrEqual(5);
    // Cabin 3 (x 13..17)
    expect(countFurnitureInArea(13, 1, 17, 7)).toBeGreaterThanOrEqual(5);
    // Cabin 4 (x 19..23)
    expect(countFurnitureInArea(19, 1, 23, 7)).toBeGreaterThanOrEqual(5);

    // 2. Conference room (x 25..34, y 1..7): table, whiteboard, screen, plants, >= 8 chairs
    expect(countFurnitureInArea(25, 1, 34, 7)).toBeGreaterThanOrEqual(14);

    // 3. Meeting room (x 36..42, y 1..7): table, whiteboard, 4-6 chairs, plant
    expect(countFurnitureInArea(36, 1, 42, 7)).toBeGreaterThanOrEqual(8);

    // 4. Open workspace (y 9..19, x 1..42): 14 desk pods, printer, cooler, whiteboard, plants
    // 14 pods * ~5 tiles per pod + peripherals >= 70 furniture tiles
    expect(countFurnitureInArea(1, 9, 42, 19)).toBeGreaterThanOrEqual(70);

    // 5. Reception (x 1..13, y 21..26): reception desk, sofas, plants
    expect(countFurnitureInArea(1, 21, 13, 26)).toBeGreaterThanOrEqual(5);

    // 6. Pantry / cafeteria (x 15..27, y 21..26): counter, fridge, sink, coffee machine, tables + chairs
    expect(countFurnitureInArea(15, 21, 27, 26)).toBeGreaterThanOrEqual(12);

    // 7. Lounge (x 29..42, y 21..26): sofas, TV, bookshelves, vending machine, game table, plants
    expect(countFurnitureInArea(29, 21, 42, 26)).toBeGreaterThanOrEqual(10);
  });

  it('validates lobby.json: spawn is walkable, changing room and all 12 door slots are reachable', () => {
    const lobbyPath = path.join(mapsDir, 'lobby.json');
    expect(fs.existsSync(lobbyPath)).toBe(true);

    const map: TiledMap = JSON.parse(fs.readFileSync(lobbyPath, 'utf8'));
    const collisionLayer = map.layers.find((l) => l.name === 'collision');
    const spawnsLayer = map.layers.find((l) => l.name === 'spawns');
    const interactiveLayer = map.layers.find((l) => l.name === 'interactive');
    const doorSlotsLayer = map.layers.find((l) => l.name === 'door_slots');

    expect(collisionLayer).toBeDefined();
    expect(spawnsLayer).toBeDefined();
    expect(doorSlotsLayer).toBeDefined();
    expect(interactiveLayer).toBeDefined();

    const spawnObj = spawnsLayer!.objects![0];
    const spawnX = Math.floor(spawnObj.x / map.tilewidth);
    const spawnY = Math.floor(spawnObj.y / map.tileheight);

    // Spawn must not be blocked
    const spawnIdx = spawnY * map.width + spawnX;
    expect(collisionLayer!.data![spawnIdx]).toBe(0);

    // Flood fill from spawn
    const reachable = floodFillReachable(
      map.width,
      map.height,
      collisionLayer!.data!,
      spawnX,
      spawnY
    );

    expect(reachable.size).toBeGreaterThan(200);

    // Changing room, create office, join office, notice board are reachable
    for (const obj of interactiveLayer!.objects!) {
      const tileX = Math.floor(obj.x / map.tilewidth);
      const tileY = Math.floor(obj.y / map.tileheight);

      const isReachable =
        reachable.has(`${tileX},${tileY}`) ||
        reachable.has(`${tileX},${tileY + 1}`) ||
        reachable.has(`${tileX},${tileY - 1}`) ||
        reachable.has(`${tileX + 1},${tileY}`) ||
        reachable.has(`${tileX - 1},${tileY}`);

      expect(isReachable).toBe(true);
    }

    // All 12 door slots must have reachable approach tiles
    expect(doorSlotsLayer!.objects!).toHaveLength(12);
    for (const slot of doorSlotsLayer!.objects!) {
      const tileX = Math.floor(slot.x / map.tilewidth);
      const tileY = Math.floor(slot.y / map.tileheight);

      const isSlotReachable =
        reachable.has(`${tileX},${tileY + 1}`) ||
        reachable.has(`${tileX},${tileY}`) ||
        reachable.has(`${tileX},${tileY - 1}`);

      expect(isSlotReachable).toBe(true);
    }
  });
});
