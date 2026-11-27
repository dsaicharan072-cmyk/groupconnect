// ============================================================
//  tools/make-custom-sprites-32.ts
//  Generates 32x32 pixel-art sprites for modern office items
//  missing from Kenney's medieval roguelike packs.
//  Styled with 2px dark outlines matching Kenney's upscaled aesthetic.
// ============================================================

import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';

const OUT_DIR = path.resolve('client/public/assets/custom');
if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

type Color = [number, number, number, number]; // RGBA

const PALETTE: Record<string, Color> = {
  trans:       [0, 0, 0, 0],
  outline:     [30, 30, 42, 255],     // Dark Kenney outline
  darkGrey:    [58, 62, 78, 255],
  midGrey:     [115, 122, 142, 255],
  lightGrey:   [195, 202, 218, 255],
  white:       [245, 247, 255, 255],
  blueGlow:    [95, 160, 240, 255],   // Screen glow
  screenBg:    [34, 46, 68, 255],
  darkBlue:    [38, 70, 110, 255],
  cyanWater:   [100, 200, 235, 220],
  redTap:      [230, 75, 75, 255],
  blueTap:     [60, 140, 230, 255],
  paper:       [240, 238, 226, 255],
  paperLine:   [180, 175, 165, 255],
  woodDark:    [92, 54, 30, 255],
  woodMid:     [150, 95, 52, 255],
  greenChart:  [76, 175, 80, 255],
  exitGreen:   [46, 204, 113, 255],
  yellowPin:   [255, 215, 0, 255],
  coffee:      [110, 65, 40, 255],
  mugCeramic:  [230, 90, 80, 255],
  vendingGlass:[40, 80, 120, 200],
  snackRed:    [220, 60, 60, 255],
  snackYellow: [240, 200, 50, 255],
  snackBlue:   [50, 120, 220, 255],
  feltGreen:   [34, 139, 34, 255],
};

interface SpritePattern {
  name: string;
  pixels: (col: Color) => void;
}

function create32x32PNG(drawFn: (setPixel: (x: number, y: number, color: Color) => void) => void): PNG {
  const png = new PNG({ width: 32, height: 32 });
  // Init transparent
  for (let i = 0; i < 32 * 32 * 4; i += 4) {
    png.data[i] = 0;
    png.data[i + 1] = 0;
    png.data[i + 2] = 0;
    png.data[i + 3] = 0;
  }

  const setPixel = (x: number, y: number, color: Color) => {
    if (x < 0 || x >= 32 || y < 0 || y >= 32) return;
    const idx = (y * 32 + x) * 4;
    png.data[idx] = color[0];
    png.data[idx + 1] = color[1];
    png.data[idx + 2] = color[2];
    png.data[idx + 3] = color[3];
  };

  drawFn(setPixel);
  return png;
}

const fillRect = (setPixel: any, x1: number, y1: number, w: number, h: number, color: Color) => {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      setPixel(x1 + dx, y1 + dy, color);
    }
  }
};

const strokeRect = (setPixel: any, x1: number, y1: number, w: number, h: number, color: Color) => {
  for (let x = x1; x < x1 + w; x++) {
    setPixel(x, y1, color);
    setPixel(x, y1 + h - 1, color);
  }
  for (let y = y1; y < y1 + h; y++) {
    setPixel(x1, y, color);
    setPixel(x1 + w - 1, y, color);
  }
};

// --- SPRITE DEFINITIONS ---

// 0: MONITOR (Modern Desktop Monitor on stand)
function drawMonitor(setPixel: any) {
  // Bezel outline
  fillRect(setPixel, 4, 4, 24, 18, PALETTE.outline);
  fillRect(setPixel, 6, 6, 20, 14, PALETTE.darkGrey);
  fillRect(setPixel, 7, 7, 18, 12, PALETTE.screenBg);
  // Screen content (code lines / browser)
  fillRect(setPixel, 9, 9, 8, 2, PALETTE.blueGlow);
  fillRect(setPixel, 9, 12, 12, 2, PALETTE.greenChart);
  fillRect(setPixel, 9, 15, 6, 2, PALETTE.white);
  // Stand stem
  fillRect(setPixel, 14, 22, 4, 5, PALETTE.outline);
  fillRect(setPixel, 15, 22, 2, 5, PALETTE.lightGrey);
  // Stand base
  fillRect(setPixel, 10, 27, 12, 3, PALETTE.outline);
  fillRect(setPixel, 11, 28, 10, 1, PALETTE.lightGrey);
}

// 1: LAPTOP (Open silver laptop)
function drawLaptop(setPixel: any) {
  // Screen bezel
  fillRect(setPixel, 6, 8, 20, 13, PALETTE.outline);
  fillRect(setPixel, 7, 9, 18, 11, PALETTE.lightGrey);
  fillRect(setPixel, 8, 10, 16, 9, PALETTE.screenBg);
  fillRect(setPixel, 10, 12, 10, 2, PALETTE.blueGlow);
  fillRect(setPixel, 10, 15, 6, 2, PALETTE.greenChart);
  // Keyboard base
  fillRect(setPixel, 4, 21, 24, 6, PALETTE.outline);
  fillRect(setPixel, 5, 22, 22, 4, PALETTE.midGrey);
  fillRect(setPixel, 7, 23, 18, 2, PALETTE.darkGrey); // keyboard
}

// 2: WATER_COOLER (Office bottled water dispenser)
function drawWaterCooler(setPixel: any) {
  // Bottle outline & cyan water
  fillRect(setPixel, 10, 2, 12, 12, PALETTE.outline);
  fillRect(setPixel, 11, 3, 10, 10, PALETTE.cyanWater);
  fillRect(setPixel, 13, 5, 2, 6, PALETTE.white); // water highlight
  // Body outline
  fillRect(setPixel, 8, 14, 16, 17, PALETTE.outline);
  fillRect(setPixel, 9, 15, 14, 15, PALETTE.white);
  // Spigot recess
  fillRect(setPixel, 11, 17, 10, 6, PALETTE.darkGrey);
  fillRect(setPixel, 12, 18, 8, 4, PALETTE.midGrey);
  setPixel(13, 18, PALETTE.blueTap);
  setPixel(17, 18, PALETTE.redTap);
  // Drip tray
  fillRect(setPixel, 11, 22, 10, 1, PALETTE.outline);
}

// 3: WHITEBOARD (Wheeled office presentation whiteboard)
function drawWhiteboard(setPixel: any) {
  // Frame
  fillRect(setPixel, 2, 2, 28, 22, PALETTE.outline);
  fillRect(setPixel, 4, 4, 24, 18, PALETTE.midGrey);
  fillRect(setPixel, 5, 5, 22, 16, PALETTE.white);
  // Board markings (charts & writing)
  fillRect(setPixel, 7, 7, 8, 2, PALETTE.darkBlue);
  fillRect(setPixel, 7, 10, 12, 2, PALETTE.blueGlow);
  fillRect(setPixel, 7, 13, 5, 2, PALETTE.redTap);
  // Bar chart
  fillRect(setPixel, 18, 14, 2, 5, PALETTE.greenChart);
  fillRect(setPixel, 21, 11, 2, 8, PALETTE.blueGlow);
  fillRect(setPixel, 24, 8, 2, 11, PALETTE.redTap);
  // Marker tray
  fillRect(setPixel, 4, 24, 24, 2, PALETTE.lightGrey);
  // Legs and wheels
  fillRect(setPixel, 5, 26, 3, 5, PALETTE.outline);
  fillRect(setPixel, 24, 26, 3, 5, PALETTE.outline);
  fillRect(setPixel, 4, 30, 5, 2, PALETTE.darkGrey);
  fillRect(setPixel, 23, 30, 5, 2, PALETTE.darkGrey);
}

// 4: CONFERENCE_SCREEN (Wall-mounted 32x32 big presentation screen)
function drawConferenceScreen(setPixel: any) {
  // Outer frame
  fillRect(setPixel, 1, 3, 30, 24, PALETTE.outline);
  fillRect(setPixel, 3, 5, 26, 20, PALETTE.darkGrey);
  fillRect(setPixel, 4, 6, 24, 18, PALETTE.screenBg);
  // High-res chart / video call layout
  fillRect(setPixel, 6, 8, 10, 6, PALETTE.darkBlue);
  fillRect(setPixel, 7, 9, 8, 4, PALETTE.blueGlow);
  fillRect(setPixel, 18, 8, 8, 4, PALETTE.greenChart);
  fillRect(setPixel, 6, 16, 20, 2, PALETTE.white);
  fillRect(setPixel, 6, 19, 14, 2, PALETTE.lightGrey);
  // Power LED
  setPixel(16, 25, PALETTE.greenChart);
}

// 5: PRINTER (Office floor multi-function printer / scanner)
function drawPrinter(setPixel: any) {
  // Main body
  fillRect(setPixel, 4, 8, 24, 22, PALETTE.outline);
  fillRect(setPixel, 6, 10, 20, 19, PALETTE.white);
  // Scanner glass lid
  fillRect(setPixel, 6, 8, 20, 3, PALETTE.midGrey);
  // Screen & buttons
  fillRect(setPixel, 8, 12, 6, 4, PALETTE.blueGlow);
  setPixel(16, 13, PALETTE.greenChart);
  setPixel(18, 13, PALETTE.redTap);
  // Paper output tray
  fillRect(setPixel, 6, 18, 20, 4, PALETTE.darkGrey);
  fillRect(setPixel, 8, 19, 14, 2, PALETTE.paper);
  // Lower paper drawer
  fillRect(setPixel, 8, 25, 16, 3, PALETTE.lightGrey);
}

// 6: VENDING_MACHINE (Snack & drink vending machine for lounge)
function drawVendingMachine(setPixel: any) {
  // Outer frame
  fillRect(setPixel, 4, 1, 24, 30, PALETTE.outline);
  fillRect(setPixel, 6, 3, 20, 27, PALETTE.darkGrey);
  // Glass display
  fillRect(setPixel, 7, 4, 18, 17, PALETTE.vendingGlass);
  // Row 1 drinks/cans
  fillRect(setPixel, 9, 6, 3, 4, PALETTE.snackRed);
  fillRect(setPixel, 13, 6, 3, 4, PALETTE.snackYellow);
  fillRect(setPixel, 17, 6, 3, 4, PALETTE.snackBlue);
  fillRect(setPixel, 21, 6, 3, 4, PALETTE.greenChart);
  // Shelf
  fillRect(setPixel, 8, 11, 16, 1, PALETTE.lightGrey);
  // Row 2 snacks
  fillRect(setPixel, 9, 13, 3, 4, PALETTE.snackYellow);
  fillRect(setPixel, 13, 13, 3, 4, PALETTE.snackRed);
  fillRect(setPixel, 17, 13, 3, 4, PALETTE.snackBlue);
  fillRect(setPixel, 21, 13, 3, 4, PALETTE.exitGreen);
  // Interface (coin slot & keypad)
  fillRect(setPixel, 7, 23, 7, 6, PALETTE.midGrey);
  setPixel(9, 24, PALETTE.yellowPin);
  // Pickup bin
  fillRect(setPixel, 16, 24, 8, 5, PALETTE.outline);
  fillRect(setPixel, 17, 25, 6, 3, PALETTE.darkGrey);
}

// 7: TV (Lounge big flat screen TV on console)
function drawTV(setPixel: any) {
  // Bezel
  fillRect(setPixel, 3, 4, 26, 17, PALETTE.outline);
  fillRect(setPixel, 5, 6, 22, 13, PALETTE.screenBg);
  // Screen glow / media player
  fillRect(setPixel, 7, 8, 18, 8, PALETTE.blueGlow);
  fillRect(setPixel, 14, 10, 4, 4, PALETTE.white); // play triangle
  // Stand
  fillRect(setPixel, 14, 21, 4, 4, PALETTE.outline);
  fillRect(setPixel, 15, 21, 2, 4, PALETTE.lightGrey);
  fillRect(setPixel, 8, 25, 16, 2, PALETTE.outline);
  // Media console table
  fillRect(setPixel, 2, 27, 28, 4, PALETTE.outline);
  fillRect(setPixel, 3, 28, 26, 3, PALETTE.woodMid);
}

// 8: COFFEE_MACHINE (Cafeteria espresso / coffee brewer)
function drawCoffeeMachine(setPixel: any) {
  // Body
  fillRect(setPixel, 8, 6, 16, 24, PALETTE.outline);
  fillRect(setPixel, 10, 8, 12, 21, PALETTE.darkGrey);
  // Metal accents
  fillRect(setPixel, 10, 8, 12, 4, PALETTE.lightGrey);
  // Drip handle & display
  fillRect(setPixel, 12, 13, 3, 3, PALETTE.blueGlow);
  fillRect(setPixel, 17, 13, 2, 2, PALETTE.greenChart);
  // Coffee pot
  fillRect(setPixel, 11, 18, 10, 9, PALETTE.midGrey);
  fillRect(setPixel, 12, 21, 8, 5, PALETTE.coffee);
  // Drip tray
  fillRect(setPixel, 9, 28, 14, 2, PALETTE.lightGrey);
}

// 9: EXIT_SIGN (Green illuminated exit sign)
function drawExitSign(setPixel: any) {
  // Housing
  fillRect(setPixel, 2, 8, 28, 16, PALETTE.outline);
  fillRect(setPixel, 4, 10, 24, 12, PALETTE.exitGreen);
  // Running man / EXIT text silhouette
  fillRect(setPixel, 6, 12, 6, 8, PALETTE.white);
  fillRect(setPixel, 14, 12, 12, 2, PALETTE.white);
  fillRect(setPixel, 14, 15, 8, 2, PALETTE.white);
  fillRect(setPixel, 14, 18, 12, 2, PALETTE.white);
}

// 10: GAME_TABLE (Lounge foosball / game table)
function drawGameTable(setPixel: any) {
  // Outer wooden frame
  fillRect(setPixel, 2, 6, 28, 20, PALETTE.outline);
  fillRect(setPixel, 4, 8, 24, 16, PALETTE.woodMid);
  // Green playfield
  fillRect(setPixel, 6, 10, 20, 12, PALETTE.feltGreen);
  // Center line & goal
  fillRect(setPixel, 15, 10, 2, 12, PALETTE.white);
  // Foosball player rods (steel bars)
  fillRect(setPixel, 0, 12, 32, 2, PALETTE.lightGrey);
  fillRect(setPixel, 0, 18, 32, 2, PALETTE.lightGrey);
  // Table legs
  fillRect(setPixel, 4, 26, 4, 5, PALETTE.woodDark);
  fillRect(setPixel, 24, 26, 4, 5, PALETTE.woodDark);
}

// 11: RECEPTION_DESK (Corner curved reception counter)
function drawReceptionDesk(setPixel: any) {
  fillRect(setPixel, 2, 6, 28, 24, PALETTE.outline);
  fillRect(setPixel, 4, 8, 24, 20, PALETTE.woodMid);
  fillRect(setPixel, 4, 8, 24, 5, PALETTE.lightGrey); // top counter ledge
  fillRect(setPixel, 6, 16, 20, 2, PALETTE.woodDark); // trim
}

// 12: PAPER_STACK
function drawPaperStack(setPixel: any) {
  fillRect(setPixel, 8, 14, 16, 14, PALETTE.outline);
  fillRect(setPixel, 9, 15, 14, 12, PALETTE.paper);
  fillRect(setPixel, 11, 17, 10, 2, PALETTE.paperLine);
  fillRect(setPixel, 11, 20, 8, 2, PALETTE.paperLine);
  fillRect(setPixel, 11, 23, 10, 2, PALETTE.paperLine);
}

// 13: COFFEE_MUG
function drawCoffeeMug(setPixel: any) {
  fillRect(setPixel, 10, 12, 12, 14, PALETTE.outline);
  fillRect(setPixel, 12, 14, 8, 10, PALETTE.mugCeramic);
  fillRect(setPixel, 13, 14, 6, 3, PALETTE.coffee);
  // Handle
  fillRect(setPixel, 6, 15, 5, 8, PALETTE.outline);
  fillRect(setPixel, 7, 17, 3, 4, PALETTE.trans);
}

const SPRITES: { name: string; draw: (setPixel: any) => void }[] = [
  { name: 'monitor_32.png',           draw: drawMonitor },
  { name: 'laptop_32.png',            draw: drawLaptop },
  { name: 'water_cooler_32.png',      draw: drawWaterCooler },
  { name: 'whiteboard_32.png',        draw: drawWhiteboard },
  { name: 'conference_screen_32.png', draw: drawConferenceScreen },
  { name: 'printer_32.png',           draw: drawPrinter },
  { name: 'vending_machine_32.png',   draw: drawVendingMachine },
  { name: 'tv_32.png',                draw: drawTV },
  { name: 'coffee_machine_32.png',    draw: drawCoffeeMachine },
  { name: 'exit_sign_32.png',         draw: drawExitSign },
  { name: 'game_table_32.png',        draw: drawGameTable },
  { name: 'reception_desk_32.png',    draw: drawReceptionDesk },
  { name: 'paper_stack_32.png',       draw: drawPaperStack },
  { name: 'coffee_mug_32.png',        draw: drawCoffeeMug },
];

// Generate individual files
for (const s of SPRITES) {
  const png = create32x32PNG(s.draw);
  const outPath = path.join(OUT_DIR, s.name);
  fs.writeFileSync(outPath, PNG.sync.write(png));
}
console.log(`[sprites] Generated ${SPRITES.length} custom 32x32 sprites in ${OUT_DIR}`);

// Combine into single tileset strip (columns = 16, rows = 1, each 32x32)
const TILESET_COLS = 16;
const tilesetPng = new PNG({ width: TILESET_COLS * 32, height: 32 });
for (let i = 0; i < TILESET_COLS * 32 * 32 * 4; i++) {
  tilesetPng.data[i] = 0;
}

for (let i = 0; i < SPRITES.length; i++) {
  const spritePng = create32x32PNG(SPRITES[i].draw);
  const offsetX = i * 32;
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const srcIdx = (y * 32 + x) * 4;
      const dstIdx = (y * tilesetPng.width + (offsetX + x)) * 4;
      tilesetPng.data[dstIdx] = spritePng.data[srcIdx];
      tilesetPng.data[dstIdx + 1] = spritePng.data[srcIdx + 1];
      tilesetPng.data[dstIdx + 2] = spritePng.data[srcIdx + 2];
      tilesetPng.data[dstIdx + 3] = spritePng.data[srcIdx + 3];
    }
  }
}

const tilesetDst = path.join(OUT_DIR, 'custom_tileset_32.png');
fs.writeFileSync(tilesetDst, PNG.sync.write(tilesetPng));
console.log(`[sprites] Combined tileset saved to ${tilesetDst} (${tilesetPng.width}x${tilesetPng.height})`);
