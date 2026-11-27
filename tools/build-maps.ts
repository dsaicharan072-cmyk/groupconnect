// ============================================================
//  tools/build-maps.ts
//  Generates client/public/maps/office.json (44x28 Tiled JSON format)
//  and client/public/maps/lobby.json using upscaled 32x32 tilesets.
// ============================================================

import fs from 'fs';
import path from 'path';

export const MAP_COLS = 44;
export const MAP_ROWS = 28;
export const TILE_SIZE = 32;

// Tileset First GIDs
const GID_RPG = 1;
const GID_INDOOR = 1768;
const GID_CUSTOM = 2254;

const rpg = (id: number) => id;
const indoor = (col: number, row: number) => GID_INDOOR + (row * 27 + col);
const custom = (idx: number) => GID_CUSTOM + idx;

// Named Tile Constants
export const TILES = {
  EMPTY: 0,

  // Floors (RPG)
  WOOD_FLOOR_1: 120, // Warm wood planks
  WOOD_FLOOR_2: 234, // Parquet wood variation 1
  WOOD_FLOOR_3: 235, // Parquet wood variation 2
  CARPET_TL:    923,
  CARPET_T:     924,
  CARPET_TR:    925,
  CARPET_L:     980,
  CARPET_MID:   981,
  CARPET_R:     982,
  CARPET_BL:    1037,
  CARPET_B:     1038,
  CARPET_BR:    1039,
  CHECKER_TILE_1: 687, // Teal ceramic
  CHECKER_TILE_2: 688, // Grey ceramic

  // Walls with front faces & caps
  WALL_TOP_L:    701,
  WALL_TOP_MID:  699,
  WALL_TOP_R:    702,
  WALL_VERT_L:   757,
  WALL_FACE_UP:  874,
  WALL_FACE_LO:  869,
  WALL_VERT_R:   758,
  WALL_CORNER_BL:870,
  WALL_CORNER_BR:873,
  DOORWAY_L:     870,
  DOORWAY_R:     872,
  DOOR_WOOD:     202,

  // Indoors Furniture
  DESK_OAK:      indoor(0, 4),
  DESK_DRAWER:   indoor(1, 4),
  TABLE_WOOD:    indoor(2, 4),
  CONF_TABLE_L:  indoor(0, 5),
  CONF_TABLE_M:  indoor(1, 5),
  CONF_TABLE_R:  indoor(2, 5),
  OFFICE_CHAIR:  indoor(0, 1),
  CHAIR_RIGHT:   indoor(1, 1),
  CHAIR_LEFT:    indoor(2, 1),
  SOFA_L:        indoor(0, 7),
  SOFA_M:        indoor(1, 7),
  SOFA_R:        indoor(2, 7),
  SOFA_SINGLE:   indoor(3, 7),
  BOOKSHELF_TOP: 312,
  BOOKSHELF_BTM: 369,
  CABINET:       indoor(1, 10),
  COUNTER_SINK:  indoor(0, 8),
  COUNTER_TOP:   indoor(1, 8),
  FRIDGE:        indoor(2, 8),
  PLANT_POT:     indoor(9, 7),
  PLANT_TALL:    indoor(10, 7),

  // Custom 32x32 Office Sprites
  MONITOR:           custom(0),
  LAPTOP:            custom(1),
  WATER_COOLER:      custom(2),
  WHITEBOARD:        custom(3),
  CONFERENCE_SCREEN: custom(4),
  PRINTER:           custom(5),
  VENDING_MACHINE:   custom(6),
  TV:                custom(7),
  COFFEE_MACHINE:    custom(8),
  EXIT_SIGN:         custom(9),
  GAME_TABLE:        custom(10),
  RECEPTION_DESK:    custom(11),
  PAPER_STACK:       custom(12),
  COFFEE_MUG:        custom(13),
};

export function buildMapJSON() {
  const size = MAP_COLS * MAP_ROWS;

  const ground = new Array(size).fill(TILES.WOOD_FLOOR_1);
  const walls = new Array(size).fill(TILES.EMPTY);
  const decor_below = new Array(size).fill(TILES.EMPTY);
  const furniture = new Array(size).fill(TILES.EMPTY);
  const decor_above = new Array(size).fill(TILES.EMPTY);
  const collision = new Array(size).fill(0);

  const idx = (x: number, y: number) => y * MAP_COLS + x;

  const setTile = (arr: number[], x: number, y: number, gid: number) => {
    if (x >= 0 && x < MAP_COLS && y >= 0 && y < MAP_ROWS) {
      arr[idx(x, y)] = gid;
    }
  };

  const setSolid = (x: number, y: number) => {
    if (x >= 0 && x < MAP_COLS && y >= 0 && y < MAP_ROWS) {
      collision[idx(x, y)] = 1;
    }
  };

  // 1. FLOORS
  for (let y = 0; y < MAP_ROWS; y++) {
    for (let x = 0; x < MAP_COLS; x++) {
      // Cabins (top row, y 1..7)
      if (y >= 1 && y <= 7) {
        if (x >= 1 && x <= 5) {
          ground[idx(x, y)] = TILES.WOOD_FLOOR_2; // Cabin 1
        } else if (x >= 7 && x <= 11) {
          ground[idx(x, y)] = TILES.WOOD_FLOOR_3; // Cabin 2
        } else if (x >= 13 && x <= 17) {
          ground[idx(x, y)] = TILES.WOOD_FLOOR_2; // Cabin 3
        } else if (x >= 19 && x <= 23) {
          ground[idx(x, y)] = TILES.WOOD_FLOOR_3; // Cabin 4
        } else if (x >= 25 && x <= 34) {
          // Conference Room carpet
          ground[idx(x, y)] = TILES.CARPET_MID;
        } else if (x >= 36 && x <= 42) {
          // Meeting Room carpet
          ground[idx(x, y)] = TILES.CARPET_MID;
        }
      }
      // Reception (x 1..13, y 21..26)
      else if (x >= 1 && x <= 13 && y >= 21 && y <= 26) {
        ground[idx(x, y)] = TILES.CHECKER_TILE_2;
      }
      // Cafeteria / Pantry (x 15..27, y 21..26)
      else if (x >= 15 && x <= 27 && y >= 21 && y <= 26) {
        ground[idx(x, y)] = (x + y) % 2 === 0 ? TILES.CHECKER_TILE_1 : TILES.CHECKER_TILE_2;
      }
      // Lounge (x 29..42, y 21..26)
      else if (x >= 29 && x <= 42 && y >= 21 && y <= 26) {
        ground[idx(x, y)] = TILES.WOOD_FLOOR_3;
      }
      // Open Workspace & Corridor (y 8..20)
      else {
        ground[idx(x, y)] = TILES.WOOD_FLOOR_1;
      }
    }
  }

  // 2. WALLS

  // Outer border walls
  for (let x = 0; x < MAP_COLS; x++) {
    // Top border wall (row 0)
    setTile(walls, x, 0, TILES.WALL_TOP_MID);
    setSolid(x, 0);

    // Bottom border wall (row 27)
    if (x === 6 || x === 7) {
      // Exit door to lobby at x 6..7
      setTile(decor_below, x, 27, TILES.DOOR_WOOD);
      setTile(decor_above, x, 27, TILES.EXIT_SIGN);
      // Row 27 door is walkable transition
      // collision remains 0
    } else {
      setTile(walls, x, 27, TILES.WALL_FACE_LO);
      setSolid(x, 27);
    }
  }

  for (let y = 0; y < MAP_ROWS; y++) {
    // Left outer border (col 0)
    setTile(walls, 0, y, TILES.WALL_VERT_L);
    setSolid(0, y);

    // Right outer border (col 43)
    setTile(walls, 43, y, TILES.WALL_VERT_R);
    setSolid(43, y);
  }

  // Outer corners
  setTile(walls, 0, 0, TILES.WALL_TOP_L);
  setTile(walls, 43, 0, TILES.WALL_TOP_R);
  setTile(walls, 0, 27, TILES.WALL_CORNER_BL);
  setTile(walls, 43, 27, TILES.WALL_CORNER_BR);

  // Top row vertical divider walls at x = 6, 12, 18, 24, 35 (rows y 1..7)
  const topDividers = [6, 12, 18, 24, 35];
  for (const divX of topDividers) {
    for (let y = 1; y <= 7; y++) {
      setTile(walls, divX, y, TILES.WALL_VERT_L);
      setSolid(divX, y);
    }
  }

  // Top row south wall at row y = 8 with doors:
  // Cabin 1 door: x 3-4
  // Cabin 2 door: x 9-10
  // Cabin 3 door: x 15-16
  // Cabin 4 door: x 21-22
  // Conference door: x 29-30
  // Meeting room door: x 39-40
  const topDoors = new Set([3, 4, 9, 10, 15, 16, 21, 22, 29, 30, 39, 40]);
  for (let x = 1; x <= 42; x++) {
    if (topDoors.has(x)) {
      // 2-tile wide door gap
      setTile(decor_below, x, 8, TILES.WOOD_FLOOR_1);
    } else {
      setTile(walls, x, 8, TILES.WALL_TOP_MID);
      setSolid(x, 8);
    }
  }

  // Bottom row wall at row y = 20 with openings:
  // Reception opening: x 5-8
  // Pantry opening: x 19-22
  // Lounge opening: x 33-36
  const bottomOpenings = new Set([5, 6, 7, 8, 19, 20, 21, 22, 33, 34, 35, 36]);
  for (let x = 1; x <= 42; x++) {
    if (bottomOpenings.has(x)) {
      setTile(decor_below, x, 20, TILES.WOOD_FLOOR_1);
    } else {
      setTile(walls, x, 20, TILES.WALL_TOP_MID);
      setSolid(x, 20);
    }
  }

  // Bottom row vertical dividers at x = 14 and x = 28 (rows y 21..26)
  // 2-tile doorway at y 23-24 each
  for (const divX of [14, 28]) {
    for (let y = 21; y <= 26; y++) {
      if (y === 23 || y === 24) {
        setTile(decor_below, divX, y, TILES.WOOD_FLOOR_1);
      } else {
        setTile(walls, divX, y, TILES.WALL_VERT_L);
        setSolid(divX, y);
      }
    }
  }

  // 3. FURNITURE & DECOR

  // ---- CABINS 1 to 4 (y 1..7) ----
  // Cabin 1: x 1..5
  setTile(furniture, 2, 3, TILES.DESK_OAK);
  setTile(furniture, 2, 3, TILES.MONITOR);
  setSolid(2, 3);
  setTile(furniture, 2, 2, TILES.OFFICE_CHAIR); // Executive chair
  setTile(furniture, 2, 5, TILES.CHAIR_RIGHT);  // Visitor chair 1
  setTile(furniture, 3, 5, TILES.CHAIR_LEFT);   // Visitor chair 2
  setTile(furniture, 5, 2, TILES.BOOKSHELF_BTM);
  setSolid(5, 2);
  setTile(furniture, 1, 2, TILES.PLANT_POT);
  setSolid(1, 2);

  // Cabin 2: x 7..11
  setTile(furniture, 8, 3, TILES.DESK_DRAWER);
  setTile(furniture, 8, 3, TILES.LAPTOP);
  setSolid(8, 3);
  setTile(furniture, 8, 2, TILES.OFFICE_CHAIR);
  setTile(furniture, 8, 5, TILES.CHAIR_RIGHT);
  setTile(furniture, 9, 5, TILES.CHAIR_LEFT);
  setTile(furniture, 11, 2, TILES.BOOKSHELF_BTM);
  setSolid(11, 2);
  setTile(furniture, 7, 2, TILES.PLANT_TALL);
  setSolid(7, 2);

  // Cabin 3: x 13..17
  setTile(furniture, 14, 3, TILES.DESK_OAK);
  setTile(furniture, 14, 3, TILES.MONITOR);
  setSolid(14, 3);
  setTile(furniture, 14, 2, TILES.OFFICE_CHAIR);
  setTile(furniture, 14, 5, TILES.CHAIR_RIGHT);
  setTile(furniture, 15, 5, TILES.CHAIR_LEFT);
  setTile(furniture, 17, 2, TILES.BOOKSHELF_BTM);
  setSolid(17, 2);
  setTile(furniture, 13, 2, TILES.PLANT_POT);
  setSolid(13, 2);

  // Cabin 4: x 19..23
  setTile(furniture, 20, 3, TILES.DESK_DRAWER);
  setTile(furniture, 20, 3, TILES.LAPTOP);
  setSolid(20, 3);
  setTile(furniture, 20, 2, TILES.OFFICE_CHAIR);
  setTile(furniture, 20, 5, TILES.CHAIR_RIGHT);
  setTile(furniture, 21, 5, TILES.CHAIR_LEFT);
  setTile(furniture, 23, 2, TILES.BOOKSHELF_BTM);
  setSolid(23, 2);
  setTile(furniture, 19, 2, TILES.PLANT_TALL);
  setSolid(19, 2);

  // ---- CONFERENCE ROOM (x 25..34, y 1..7, Capacity 10) ----
  // Long table: x 27..32, y 4 (6 tiles)
  for (let x = 27; x <= 32; x++) {
    const tile = x === 27 ? TILES.CONF_TABLE_L : x === 32 ? TILES.CONF_TABLE_R : TILES.CONF_TABLE_M;
    setTile(furniture, x, 4, tile);
    setSolid(x, 4);

    // Chairs along top and bottom (10 chairs)
    if (x >= 28 && x <= 32) {
      setTile(furniture, x, 3, TILES.OFFICE_CHAIR);
      setTile(furniture, x, 5, TILES.OFFICE_CHAIR);
    }
  }
  setTile(furniture, 26, 4, TILES.CHAIR_RIGHT);
  setTile(furniture, 33, 4, TILES.CHAIR_LEFT);

  // Whiteboard & Presentation Screen
  setTile(furniture, 26, 2, TILES.WHITEBOARD);
  setSolid(26, 2);
  setTile(furniture, 29, 2, TILES.CONFERENCE_SCREEN);
  setSolid(29, 2);
  setTile(furniture, 30, 2, TILES.CONFERENCE_SCREEN);
  setSolid(30, 2);

  // Plants
  setTile(furniture, 25, 2, TILES.PLANT_TALL);
  setSolid(25, 2);
  setTile(furniture, 34, 2, TILES.PLANT_TALL);
  setSolid(34, 2);

  // ---- MEETING ROOM (x 36..42, y 1..7) ----
  // Smaller table with 4-6 chairs
  setTile(furniture, 38, 4, TILES.CONF_TABLE_L);
  setTile(furniture, 39, 4, TILES.CONF_TABLE_M);
  setTile(furniture, 40, 4, TILES.CONF_TABLE_R);
  setSolid(38, 4);
  setSolid(39, 4);
  setSolid(40, 4);

  setTile(furniture, 38, 3, TILES.OFFICE_CHAIR);
  setTile(furniture, 39, 3, TILES.OFFICE_CHAIR);
  setTile(furniture, 40, 3, TILES.OFFICE_CHAIR);
  setTile(furniture, 38, 5, TILES.OFFICE_CHAIR);
  setTile(furniture, 39, 5, TILES.OFFICE_CHAIR);
  setTile(furniture, 40, 5, TILES.OFFICE_CHAIR);

  setTile(furniture, 39, 2, TILES.WHITEBOARD);
  setSolid(39, 2);
  setTile(furniture, 42, 2, TILES.PLANT_POT);
  setSolid(42, 2);

  // ---- OPEN WORKSPACE (y 9..19, x 1..42) ----
  // 14 desk pods at cols x = 3, 9, 15, 21, 27, 33, 39, rows y = 11 and y = 16
  const podCols = [3, 9, 15, 21, 27, 33, 39];
  const podRows = [11, 16];

  for (const px of podCols) {
    for (const py of podRows) {
      // Chair at (x, y - 1)
      setTile(furniture, px, py - 1, TILES.OFFICE_CHAIR);

      // Desks at (x, y) and (x, y + 1) with computers
      setTile(furniture, px, py, TILES.DESK_OAK);
      setTile(furniture, px, py, TILES.MONITOR);
      setSolid(px, py);

      setTile(furniture, px, py + 1, TILES.DESK_DRAWER);
      setTile(furniture, px, py + 1, TILES.LAPTOP);
      setSolid(px, py + 1);

      // Desks side companions at (x + 1, y) and (x + 1, y + 1)
      setTile(furniture, px + 1, py, TILES.DESK_DRAWER);
      setSolid(px + 1, py);
      setTile(furniture, px + 1, py + 1, TILES.DESK_OAK);
      setSolid(px + 1, py + 1);

      // Chair at (x + 1, y + 2)
      setTile(furniture, px + 1, py + 2, TILES.OFFICE_CHAIR);
    }
  }

  // Walkable aisles on y 9, 14, 19 remain clear of blocking solids
  // Printer corner (x 1, y 11..12)
  setTile(furniture, 1, 11, TILES.PRINTER);
  setSolid(1, 11);
  setTile(furniture, 1, 12, TILES.PAPER_STACK);
  setSolid(1, 12);

  // Water cooler (x 1, y 14)
  setTile(furniture, 1, 14, TILES.WATER_COOLER);
  setSolid(1, 14);

  // Notice board (x 42, y 14)
  setTile(furniture, 42, 14, TILES.WHITEBOARD);
  setSolid(42, 14);

  // Plants in open workspace
  setTile(furniture, 1, 9, TILES.PLANT_POT);
  setSolid(1, 9);
  setTile(furniture, 42, 9, TILES.PLANT_TALL);
  setSolid(42, 9);
  setTile(furniture, 1, 19, TILES.PLANT_TALL);
  setSolid(1, 19);
  setTile(furniture, 42, 19, TILES.PLANT_POT);
  setSolid(42, 19);

  // ---- RECEPTION (x 1..13, y 21..26) ----
  // Reception desk (x 4..5, y 23)
  setTile(furniture, 4, 23, TILES.RECEPTION_DESK);
  setSolid(4, 23);
  setTile(furniture, 5, 23, TILES.RECEPTION_DESK);
  setSolid(5, 23);
  setTile(furniture, 4, 22, TILES.OFFICE_CHAIR);

  // Two sofas
  setTile(furniture, 10, 22, TILES.SOFA_L);
  setTile(furniture, 11, 22, TILES.SOFA_R);
  setSolid(10, 22);
  setSolid(11, 22);

  setTile(furniture, 10, 25, TILES.SOFA_L);
  setTile(furniture, 11, 25, TILES.SOFA_R);
  setSolid(10, 25);
  setSolid(11, 25);

  // Rug in reception
  for (let rx = 6; rx <= 9; rx++) {
    for (let ry = 23; ry <= 25; ry++) {
      setTile(decor_below, rx, ry, TILES.CARPET_MID);
    }
  }

  // Plants
  setTile(furniture, 1, 22, TILES.PLANT_TALL);
  setSolid(1, 22);
  setTile(furniture, 13, 22, TILES.PLANT_POT);
  setSolid(13, 22);

  // Exit Door at x 6..7 in bottom wall (y 26..27)
  setTile(decor_above, 6, 26, TILES.EXIT_SIGN);
  setTile(decor_above, 7, 26, TILES.EXIT_SIGN);

  // ---- PANTRY / CAFETERIA (x 15..27, y 21..26) ----
  // Counter along top (y 21)
  setTile(furniture, 16, 21, TILES.FRIDGE);
  setSolid(16, 21);
  setTile(furniture, 17, 21, TILES.COUNTER_SINK);
  setSolid(17, 21);
  setTile(furniture, 18, 21, TILES.COUNTER_TOP);
  setSolid(18, 21);
  setTile(furniture, 19, 21, TILES.COFFEE_MACHINE);
  setSolid(19, 21);
  setTile(furniture, 20, 21, TILES.COUNTER_TOP);
  setSolid(20, 21);

  // 4 dining tables with chairs
  const cafeTables = [17, 20, 23, 26];
  for (const cx of cafeTables) {
    setTile(furniture, cx, 24, TILES.TABLE_WOOD);
    setSolid(cx, 24);
    setTile(furniture, cx, 23, TILES.OFFICE_CHAIR);
    setTile(furniture, cx, 25, TILES.OFFICE_CHAIR);
  }

  // ---- LOUNGE (x 29..42, y 21..26) ----
  // Sofas & Coffee table & TV
  setTile(furniture, 33, 24, TILES.SOFA_L);
  setTile(furniture, 34, 24, TILES.SOFA_M);
  setTile(furniture, 35, 24, TILES.SOFA_R);
  setSolid(33, 24);
  setSolid(34, 24);
  setSolid(35, 24);

  // Rug under lounge
  for (let lx = 32; lx <= 36; lx++) {
    for (let ly = 23; ly <= 25; ly++) {
      if (ly !== 24 || lx < 33 || lx > 35) {
        setTile(decor_below, lx, ly, TILES.CARPET_MID);
      }
    }
  }

  // TV mounted on wall
  setTile(furniture, 34, 21, TILES.TV);
  setSolid(34, 21);

  // Bookshelves
  setTile(furniture, 30, 21, TILES.BOOKSHELF_BTM);
  setSolid(30, 21);
  setTile(furniture, 31, 21, TILES.BOOKSHELF_BTM);
  setSolid(31, 21);

  // Vending machine
  setTile(furniture, 41, 21, TILES.VENDING_MACHINE);
  setSolid(41, 21);

  // Game table
  setTile(furniture, 39, 24, TILES.GAME_TABLE);
  setTile(furniture, 40, 24, TILES.GAME_TABLE);
  setSolid(39, 24);
  setSolid(40, 24);

  // Plants
  setTile(furniture, 29, 22, TILES.PLANT_TALL);
  setSolid(29, 22);
  setTile(furniture, 42, 22, TILES.PLANT_TALL);
  setSolid(42, 22);

  // ---- SPAWN & OBJECTS ----
  const spawns = [
    {
      height: TILE_SIZE,
      id: 1,
      name: 'spawn_default',
      point: false,
      rotation: 0,
      type: 'spawn',
      visible: true,
      width: TILE_SIZE,
      x: 7 * TILE_SIZE,
      y: 24 * TILE_SIZE,
    },
  ];

  const doors = [
    // Exit door to lobby
    {
      height: TILE_SIZE,
      id: 2,
      name: 'exit_to_lobby',
      point: false,
      rotation: 0,
      type: 'door',
      visible: true,
      width: TILE_SIZE * 2,
      x: 6 * TILE_SIZE,
      y: 27 * TILE_SIZE,
      properties: [{ name: 'target', type: 'string', value: 'lobby' }],
    },
  ];

  const zones = [
    { name: 'cabin_1', x: 1, y: 1, width: 5, height: 7 },
    { name: 'cabin_2', x: 7, y: 1, width: 5, height: 7 },
    { name: 'cabin_3', x: 13, y: 1, width: 5, height: 7 },
    { name: 'cabin_4', x: 19, y: 1, width: 5, height: 7 },
    { name: 'conference', x: 25, y: 1, width: 10, height: 7, properties: [{ name: 'capacity', value: 10 }, { name: 'call', value: true }] },
    { name: 'meeting_room', x: 36, y: 1, width: 7, height: 7, properties: [{ name: 'capacity', value: 6 }, { name: 'call', value: true }] },
    { name: 'workspace', x: 1, y: 9, width: 42, height: 11 },
    { name: 'reception', x: 1, y: 21, width: 13, height: 6 },
    { name: 'cafeteria', x: 15, y: 21, width: 13, height: 6 },
    { name: 'lounge', x: 29, y: 21, width: 14, height: 6, properties: [{ name: 'capacity', value: 8 }, { name: 'call', value: true }] },
  ].map((z, i) => ({
    height: z.height * TILE_SIZE,
    id: 10 + i,
    name: z.name,
    point: false,
    rotation: 0,
    type: 'zone',
    visible: true,
    width: z.width * TILE_SIZE,
    x: z.x * TILE_SIZE,
    y: z.y * TILE_SIZE,
    properties: z.properties || [],
  }));

  const tiledMap = {
    compressionlevel: -1,
    height: MAP_ROWS,
    infinite: false,
    layers: [
      { data: ground, height: MAP_ROWS, id: 1, name: 'ground', opacity: 1, type: 'tilelayer', visible: true, width: MAP_COLS, x: 0, y: 0 },
      { data: walls, height: MAP_ROWS, id: 2, name: 'walls', opacity: 1, type: 'tilelayer', visible: true, width: MAP_COLS, x: 0, y: 0 },
      { data: decor_below, height: MAP_ROWS, id: 3, name: 'decor_below', opacity: 1, type: 'tilelayer', visible: true, width: MAP_COLS, x: 0, y: 0 },
      { data: furniture, height: MAP_ROWS, id: 4, name: 'furniture', opacity: 1, type: 'tilelayer', visible: true, width: MAP_COLS, x: 0, y: 0 },
      { data: decor_above, height: MAP_ROWS, id: 5, name: 'decor_above', opacity: 1, type: 'tilelayer', visible: true, width: MAP_COLS, x: 0, y: 0 },
      { data: collision, height: MAP_ROWS, id: 6, name: 'collision', opacity: 0, type: 'tilelayer', visible: false, width: MAP_COLS, x: 0, y: 0 },
      { draworder: 'topdown', id: 7, name: 'spawns', objects: spawns, opacity: 1, type: 'objectgroup', visible: true, x: 0, y: 0 },
      { draworder: 'topdown', id: 8, name: 'doors', objects: doors, opacity: 1, type: 'objectgroup', visible: true, x: 0, y: 0 },
      { draworder: 'topdown', id: 9, name: 'zones', objects: zones, opacity: 1, type: 'objectgroup', visible: true, x: 0, y: 0 },
    ],
    nextlayerid: 10,
    nextobjectid: 25,
    orientation: 'orthogonal',
    renderorder: 'right-down',
    tiledversion: '1.10.2',
    tileheight: TILE_SIZE,
    tilesets: [
      {
        columns: 57,
        firstgid: GID_RPG,
        image: '../assets/kenney/rpg/Spritesheet/roguelikeSheet_transparent_32.png',
        imageheight: 1052,
        imagewidth: 1936,
        margin: 0,
        name: 'roguelikeSheet_transparent',
        spacing: 2,
        tilecount: 1767,
        tileheight: TILE_SIZE,
        tilewidth: TILE_SIZE,
      },
      {
        columns: 27,
        firstgid: GID_INDOOR,
        image: '../assets/kenney/indoors/Tilesheets/roguelikeIndoor_transparent_32.png',
        imageheight: 610,
        imagewidth: 916,
        margin: 0,
        name: 'roguelikeIndoor_transparent',
        spacing: 2,
        tilecount: 486,
        tileheight: TILE_SIZE,
        tilewidth: TILE_SIZE,
      },
      {
        columns: 16,
        firstgid: GID_CUSTOM,
        image: '../assets/custom/custom_tileset_32.png',
        imageheight: 32,
        imagewidth: 512,
        margin: 0,
        name: 'custom_tileset',
        spacing: 0,
        tilecount: 16,
        tileheight: TILE_SIZE,
        tilewidth: TILE_SIZE,
      },
    ],
    tilewidth: TILE_SIZE,
    type: 'map',
    version: '1.10',
    width: MAP_COLS,
  };

  return { tiledMap, collisionGrid: collision };
}

// -------------------------------------------------------------
//  LOBBY MAP BUILDER (36x24 tiles, scaled to 32px)
// -------------------------------------------------------------
export const LOBBY_COLS = 36;
export const LOBBY_ROWS = 24;

export function buildLobbyMapJSON() {
  const size = LOBBY_COLS * LOBBY_ROWS;

  const ground = new Array(size).fill(TILES.WOOD_FLOOR_1);
  const walls = new Array(size).fill(TILES.EMPTY);
  const decor_below = new Array(size).fill(TILES.EMPTY);
  const furniture = new Array(size).fill(TILES.EMPTY);
  const decor_above = new Array(size).fill(TILES.EMPTY);
  const collision = new Array(size).fill(0);

  const idx = (x: number, y: number) => y * LOBBY_COLS + x;

  const setTile = (arr: number[], x: number, y: number, gid: number) => {
    if (x >= 0 && x < LOBBY_COLS && y >= 0 && y < LOBBY_ROWS) {
      arr[idx(x, y)] = gid;
    }
  };

  const setSolid = (x: number, y: number) => {
    if (x >= 0 && x < LOBBY_COLS && y >= 0 && y < LOBBY_ROWS) {
      collision[idx(x, y)] = 1;
    }
  };

  // Floors
  for (let y = 0; y < LOBBY_ROWS; y++) {
    for (let x = 0; x < LOBBY_COLS; x++) {
      if (x >= 28 && y <= 10) {
        // Changing room carpet
        ground[idx(x, y)] = TILES.CARPET_MID;
      } else {
        ground[idx(x, y)] = TILES.WOOD_FLOOR_1;
      }
    }
  }

  // Outer walls
  for (let x = 0; x < LOBBY_COLS; x++) {
    setTile(walls, x, 0, TILES.WALL_TOP_MID);
    setSolid(x, 0);
    setTile(walls, x, LOBBY_ROWS - 1, TILES.WALL_FACE_LO);
    setSolid(x, LOBBY_ROWS - 1);
  }
  for (let y = 0; y < LOBBY_ROWS; y++) {
    setTile(walls, 0, y, TILES.WALL_VERT_L);
    setSolid(0, y);
    setTile(walls, LOBBY_COLS - 1, y, TILES.WALL_VERT_R);
    setSolid(LOBBY_COLS - 1, y);
  }
  setTile(walls, 0, 0, TILES.WALL_TOP_L);
  setTile(walls, LOBBY_COLS - 1, 0, TILES.WALL_TOP_R);
  setTile(walls, 0, LOBBY_ROWS - 1, TILES.WALL_CORNER_BL);
  setTile(walls, LOBBY_COLS - 1, LOBBY_ROWS - 1, TILES.WALL_CORNER_BR);

  // Changing room partition at x = 27 (y 1..10)
  // Doorway at y = 8..9
  for (let y = 1; y <= 10; y++) {
    if (y === 8 || y === 9) {
      setTile(decor_below, 27, y, TILES.WOOD_FLOOR_1);
    } else {
      setTile(walls, 27, y, TILES.WALL_VERT_L);
      setSolid(27, y);
    }
  }
  // South wall of changing room at y = 10 (x 28..34)
  for (let x = 28; x <= 34; x++) {
    setTile(walls, x, 10, TILES.WALL_TOP_MID);
    setSolid(x, 10);
  }

  // Changing room mirror & wardrobe counter
  setTile(furniture, 31, 2, TILES.CONFERENCE_SCREEN); // Mirror reflection station
  setSolid(31, 2);
  setTile(furniture, 30, 2, TILES.CABINET);
  setSolid(30, 2);
  setTile(furniture, 32, 2, TILES.CABINET);
  setSolid(32, 2);
  setTile(furniture, 34, 2, TILES.PLANT_TALL);
  setSolid(34, 2);

  // Notice board at (2, 10)
  setTile(furniture, 2, 10, TILES.WHITEBOARD);
  setSolid(2, 10);

  // Create Office Door at (12, 1) and Join Office Door at (16, 1)
  // 12 Door Slots for user offices across top and middle rows
  const doorSlots: Array<{ slotIndex: number; x: number; y: number; row: number; col: number }> = [];

  // Row 0 slots (y = 1)
  const slotColsRow0 = [4, 7, 10, 19, 22, 25];
  slotColsRow0.forEach((cx, colIdx) => {
    doorSlots.push({ slotIndex: doorSlots.length, x: cx, y: 1, row: 0, col: colIdx });
    setTile(walls, cx, 1, TILES.DOOR_WOOD);
  });

  // Row 1 slots (y = 14)
  const slotColsRow1 = [4, 8, 12, 18, 22, 26];
  slotColsRow1.forEach((cx, colIdx) => {
    doorSlots.push({ slotIndex: doorSlots.length, x: cx, y: 14, row: 1, col: colIdx });
    setTile(furniture, cx, 14, TILES.DOOR_WOOD);
    setSolid(cx, 14);
  });

  // Central Lobby Runner Rug
  for (let y = 3; y <= 20; y++) {
    for (let x = 14; x <= 16; x++) {
      setTile(decor_below, x, y, TILES.CARPET_MID);
    }
  }

  // Plants & Sofas in lobby
  setTile(furniture, 2, 2, TILES.PLANT_TALL);
  setSolid(2, 2);
  setTile(furniture, 2, 20, TILES.PLANT_POT);
  setSolid(2, 20);
  setTile(furniture, 33, 20, TILES.PLANT_TALL);
  setSolid(33, 20);

  setTile(furniture, 6, 20, TILES.SOFA_L);
  setTile(furniture, 7, 20, TILES.SOFA_R);
  setSolid(6, 20);
  setSolid(7, 20);

  const spawns = [
    {
      height: TILE_SIZE,
      id: 1,
      name: 'lobby_spawn',
      point: false,
      rotation: 0,
      type: 'spawn',
      visible: true,
      width: TILE_SIZE,
      x: 15 * TILE_SIZE,
      y: 10 * TILE_SIZE,
    },
  ];

  const doorSlotObjects = doorSlots.map((s) => ({
    height: TILE_SIZE,
    id: 100 + s.slotIndex,
    name: `door_slot_${s.slotIndex}`,
    point: false,
    rotation: 0,
    type: 'door_slot',
    visible: true,
    width: TILE_SIZE,
    x: s.x * TILE_SIZE,
    y: s.y * TILE_SIZE,
    properties: [{ name: 'slotIndex', type: 'int', value: s.slotIndex }],
  }));

  const interactiveObjects = [
    {
      height: TILE_SIZE,
      id: 50,
      name: 'changing_room',
      point: false,
      rotation: 0,
      type: 'interactive',
      visible: true,
      width: TILE_SIZE * 2,
      x: 30 * TILE_SIZE,
      y: 3 * TILE_SIZE,
      properties: [{ name: 'action', type: 'string', value: 'customizer' }],
    },
    {
      height: TILE_SIZE,
      id: 51,
      name: 'notice_board',
      point: false,
      rotation: 0,
      type: 'interactive',
      visible: true,
      width: TILE_SIZE,
      x: 2 * TILE_SIZE,
      y: 10 * TILE_SIZE,
      properties: [{ name: 'action', type: 'string', value: 'notice_board' }],
    },
    {
      height: TILE_SIZE,
      id: 52,
      name: 'create_office',
      point: false,
      rotation: 0,
      type: 'interactive',
      visible: true,
      width: TILE_SIZE,
      x: 13 * TILE_SIZE,
      y: 1 * TILE_SIZE,
      properties: [{ name: 'action', type: 'string', value: 'create_office' }],
    },
    {
      height: TILE_SIZE,
      id: 53,
      name: 'join_office',
      point: false,
      rotation: 0,
      type: 'interactive',
      visible: true,
      width: TILE_SIZE,
      x: 16 * TILE_SIZE,
      y: 1 * TILE_SIZE,
      properties: [{ name: 'action', type: 'string', value: 'join_office' }],
    },
  ];

  const tiledMap = {
    compressionlevel: -1,
    height: LOBBY_ROWS,
    infinite: false,
    layers: [
      { data: ground, height: LOBBY_ROWS, id: 1, name: 'ground', opacity: 1, type: 'tilelayer', visible: true, width: LOBBY_COLS, x: 0, y: 0 },
      { data: walls, height: LOBBY_ROWS, id: 2, name: 'walls', opacity: 1, type: 'tilelayer', visible: true, width: LOBBY_COLS, x: 0, y: 0 },
      { data: decor_below, height: LOBBY_ROWS, id: 3, name: 'decor_below', opacity: 1, type: 'tilelayer', visible: true, width: LOBBY_COLS, x: 0, y: 0 },
      { data: furniture, height: LOBBY_ROWS, id: 4, name: 'furniture', opacity: 1, type: 'tilelayer', visible: true, width: LOBBY_COLS, x: 0, y: 0 },
      { data: decor_above, height: LOBBY_ROWS, id: 5, name: 'decor_above', opacity: 1, type: 'tilelayer', visible: true, width: LOBBY_COLS, x: 0, y: 0 },
      { data: collision, height: LOBBY_ROWS, id: 6, name: 'collision', opacity: 0, type: 'tilelayer', visible: false, width: LOBBY_COLS, x: 0, y: 0 },
      { draworder: 'topdown', id: 7, name: 'spawns', objects: spawns, opacity: 1, type: 'objectgroup', visible: true, x: 0, y: 0 },
      { draworder: 'topdown', id: 8, name: 'door_slots', objects: doorSlotObjects, opacity: 1, type: 'objectgroup', visible: true, x: 0, y: 0 },
      { draworder: 'topdown', id: 9, name: 'interactive', objects: interactiveObjects, opacity: 1, type: 'objectgroup', visible: true, x: 0, y: 0 },
    ],
    nextlayerid: 10,
    nextobjectid: 200,
    orientation: 'orthogonal',
    renderorder: 'right-down',
    tiledversion: '1.10.2',
    tileheight: TILE_SIZE,
    tilesets: [
      {
        columns: 57,
        firstgid: GID_RPG,
        image: '../assets/kenney/rpg/Spritesheet/roguelikeSheet_transparent_32.png',
        imageheight: 1052,
        imagewidth: 1936,
        margin: 0,
        name: 'roguelikeSheet_transparent',
        spacing: 2,
        tilecount: 1767,
        tileheight: TILE_SIZE,
        tilewidth: TILE_SIZE,
      },
      {
        columns: 27,
        firstgid: GID_INDOOR,
        image: '../assets/kenney/indoors/Tilesheets/roguelikeIndoor_transparent_32.png',
        imageheight: 610,
        imagewidth: 916,
        margin: 0,
        name: 'roguelikeIndoor_transparent',
        spacing: 2,
        tilecount: 486,
        tileheight: TILE_SIZE,
        tilewidth: TILE_SIZE,
      },
      {
        columns: 16,
        firstgid: GID_CUSTOM,
        image: '../assets/custom/custom_tileset_32.png',
        imageheight: 32,
        imagewidth: 512,
        margin: 0,
        name: 'custom_tileset',
        spacing: 0,
        tilecount: 16,
        tileheight: TILE_SIZE,
        tilewidth: TILE_SIZE,
      },
    ],
    tilewidth: TILE_SIZE,
    type: 'map',
    version: '1.10',
    width: LOBBY_COLS,
  };

  return { tiledMap, collisionGrid: collision, doorSlots };
}

// -------------------------------------------------------------
//  BUILD AND SAVE MAPS
// -------------------------------------------------------------
const outMapsDir = path.resolve('client/public/maps');
if (!fs.existsSync(outMapsDir)) {
  fs.mkdirSync(outMapsDir, { recursive: true });
}

// 1. Build office map
const { tiledMap: officeMap, collisionGrid } = buildMapJSON();
const outOfficeJsonPath = path.join(outMapsDir, 'office.json');
fs.writeFileSync(outOfficeJsonPath, JSON.stringify(officeMap, null, 2));
console.log(`Generated Tiled JSON office map (44x28): ${outOfficeJsonPath}`);

// 2. Build lobby map
const { tiledMap: lobbyMap, collisionGrid: lobbyCollision, doorSlots: lobbyDoorSlots } = buildLobbyMapJSON();
const outLobbyJsonPath = path.join(outMapsDir, 'lobby.json');
fs.writeFileSync(outLobbyJsonPath, JSON.stringify(lobbyMap, null, 2));
console.log(`Generated Tiled JSON lobby map (36x24): ${outLobbyJsonPath}`);

const mapDataTs = `// ============================================================
//  Generated Office Map Data (Generated by tools/build-maps.ts)
//  Do not edit directly. Edit tools/build-maps.ts instead.
// ============================================================

export const MAP_COLS = ${MAP_COLS};
export const MAP_ROWS = ${MAP_ROWS};
export const TILE_SIZE = ${TILE_SIZE};

export const SPAWN_POINT = { x: 7, y: 24 };

export interface RoomDefinition {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  call?: boolean;
  maxCapacity?: number;
}

export const ROOMS: RoomDefinition[] = [
  { id: 'cabin_1',      label: 'Cabin 1',          x: 1,  y: 1,  w: 5,  h: 7 },
  { id: 'cabin_2',      label: 'Cabin 2',          x: 7,  y: 1,  w: 5,  h: 7 },
  { id: 'cabin_3',      label: 'Cabin 3',          x: 13, y: 1,  w: 5,  h: 7 },
  { id: 'cabin_4',      label: 'Cabin 4',          x: 19, y: 1,  w: 5,  h: 7 },
  { id: 'conference',   label: 'Conference Room',  x: 25, y: 1,  w: 10, h: 7, call: true, maxCapacity: 10 },
  { id: 'meeting_room', label: 'Meeting Room',     x: 36, y: 1,  w: 7,  h: 7, call: true, maxCapacity: 6 },
  { id: 'workspace',    label: 'Open Workspace',   x: 1,  y: 9,  w: 42, h: 11 },
  { id: 'reception',    label: 'Reception',        x: 1,  y: 21, w: 13, h: 6 },
  { id: 'cafeteria',    label: 'Cafeteria',        x: 15, y: 21, w: 13, h: 6 },
  { id: 'lounge',       label: 'Lounge',           x: 29, y: 21, w: 14, h: 6, call: true, maxCapacity: 8 },
];

export const COLLISION_GRID: number[] = ${JSON.stringify(collisionGrid)};

export function getRoomForPosition(x: number, y: number): RoomDefinition | undefined {
  return ROOMS.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
}
`;

fs.writeFileSync(path.resolve('client/src/game/mapData.ts'), mapDataTs);
fs.writeFileSync(path.resolve('server/src/game/mapData.ts'), mapDataTs);
console.log('Synchronized client and server mapData.ts');

const lobbyMapDataTs = `// ============================================================
//  Generated Lobby Map Data (Generated by tools/build-maps.ts)
//  Do not edit directly. Edit tools/build-maps.ts instead.
// ============================================================

import type { DoorSlot } from './lobbyLayout';

export const LOBBY_COLS = ${LOBBY_COLS};
export const LOBBY_ROWS = ${LOBBY_ROWS};
export const TILE_SIZE = ${TILE_SIZE};

export const LOBBY_SPAWN = { x: 15, y: 10 };

export const LOBBY_DOOR_SLOTS: DoorSlot[] = ${JSON.stringify(lobbyDoorSlots)};

export const LOBBY_COLLISION_GRID: number[] = ${JSON.stringify(lobbyCollision)};
`;

fs.writeFileSync(path.resolve('client/src/game/lobbyMapData.ts'), lobbyMapDataTs);
console.log('Generated client/src/game/lobbyMapData.ts');
