// ============================================================
//  tools/make-outdoor-assets.ts
//  Generates 32x32 pixel-art sprites for Prompt 5 outdoor scenery:
//  - Parking lot: asphalt, white parking space lines, parked cars
//  - Park: wooden benches, flower beds, stone path, fountain, trees in planters
//  - Canal: animated flowing water frames, stone bridge
// ============================================================

import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';

const OUT_DIR = path.resolve('client/public/assets/outdoor');
if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

type Color = [number, number, number, number];

const PALETTE: Record<string, Color> = {
  trans:        [0, 0, 0, 0],
  outline:      [30, 32, 44, 255],
  asphaltDark:  [45, 48, 58, 255],
  asphaltMid:   [58, 62, 74, 255],
  asphaltLight: [72, 76, 90, 255],
  whiteStripe:  [240, 244, 252, 255],
  curbGrey:     [140, 145, 160, 255],
  planterStone: [160, 155, 145, 255],
  dirt:         [110, 75, 45, 255],
  grassDark:    [55, 120, 50, 255],
  grassMid:     [75, 155, 60, 255],
  grassLight:   [110, 190, 80, 255],
  woodDark:     [90, 55, 30, 255],
  woodMid:      [145, 90, 50, 255],
  woodLight:    [185, 125, 75, 255],
  ironLegs:     [40, 42, 50, 255],
  stoneDark:    [95, 100, 110, 255],
  stoneMid:     [140, 145, 155, 255],
  stoneLight:   [185, 190, 200, 255],
  waterDeep:    [35, 95, 165, 255],
  waterMid:     [55, 135, 215, 255],
  waterLight:   [105, 185, 245, 255],
  waterFoam:    [210, 240, 255, 255],
  flowerRed:    [225, 60, 75, 255],
  flowerYellow: [250, 215, 50, 255],
  flowerPurple: [170, 95, 220, 255],
  flowerWhite:  [255, 255, 255, 255],
  flowerCenter: [255, 200, 40, 255],

  // Car colors
  carRed:       [215, 45, 50, 255],
  carRedDark:   [150, 25, 30, 255],
  carBlue:      [45, 115, 215, 255],
  carBlueDark:  [25, 75, 155, 255],
  carSilver:    [190, 195, 205, 255],
  carSilverDark:[130, 135, 145, 255],
  carYellow:    [240, 195, 35, 255],
  carYellowDark:[175, 135, 20, 255],
  carGlass:     [40, 60, 90, 255],
  carTire:      [25, 25, 30, 255],
  carHeadlight: [255, 245, 180, 255],
  carTaillight: [240, 40, 40, 255],
};

function create32x32PNG(drawFn: (setPixel: (x: number, y: number, color: Color) => void) => void): PNG {
  const png = new PNG({ width: 32, height: 32 });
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

// 1. Asphalt Ground
function drawAsphalt(setPixel: any) {
  fillRect(setPixel, 0, 0, 32, 32, PALETTE.asphaltMid);
  // Textured gravel specks
  for (let y = 0; y < 32; y += 4) {
    for (let x = 0; x < 32; x += 4) {
      if ((x * 7 + y * 13) % 5 === 0) setPixel(x + 1, y + 1, PALETTE.asphaltLight);
      if ((x * 11 + y * 17) % 7 === 0) setPixel(x + 2, y + 3, PALETTE.asphaltDark);
    }
  }
}

// 2. Parking Space Divider Line (white vertical line on asphalt)
function drawParkingLine(setPixel: any) {
  drawAsphalt(setPixel);
  // Crisp painted parking line
  fillRect(setPixel, 0, 0, 3, 32, PALETTE.whiteStripe);
  setPixel(3, 0, PALETTE.asphaltLight);
  setPixel(3, 31, PALETTE.asphaltLight);
}

// 3. Red Car (top-down 3/4 parked vehicle)
function drawCarRed(setPixel: any) {
  drawAsphalt(setPixel);
  // Shadow
  fillRect(setPixel, 6, 4, 20, 26, [20, 22, 28, 160]);
  // Tires
  fillRect(setPixel, 5, 6, 2, 6, PALETTE.carTire);
  fillRect(setPixel, 25, 6, 2, 6, PALETTE.carTire);
  fillRect(setPixel, 5, 20, 2, 6, PALETTE.carTire);
  fillRect(setPixel, 25, 20, 2, 6, PALETTE.carTire);
  // Body outline & fill
  fillRect(setPixel, 7, 3, 18, 26, PALETTE.outline);
  fillRect(setPixel, 8, 4, 16, 24, PALETTE.carRed);
  // Roof highlight
  fillRect(setPixel, 10, 10, 12, 12, PALETTE.carRedDark);
  // Windshield & rear window
  fillRect(setPixel, 10, 7, 12, 4, PALETTE.carGlass);
  fillRect(setPixel, 10, 21, 12, 3, PALETTE.carGlass);
  // Headlights & taillights
  fillRect(setPixel, 8, 3, 3, 1, PALETTE.carHeadlight);
  fillRect(setPixel, 21, 3, 3, 1, PALETTE.carHeadlight);
  fillRect(setPixel, 8, 28, 3, 1, PALETTE.carTaillight);
  fillRect(setPixel, 21, 28, 3, 1, PALETTE.carTaillight);
}

// 4. Blue Car
function drawCarBlue(setPixel: any) {
  drawAsphalt(setPixel);
  fillRect(setPixel, 6, 4, 20, 26, [20, 22, 28, 160]);
  fillRect(setPixel, 5, 6, 2, 6, PALETTE.carTire);
  fillRect(setPixel, 25, 6, 2, 6, PALETTE.carTire);
  fillRect(setPixel, 5, 20, 2, 6, PALETTE.carTire);
  fillRect(setPixel, 25, 20, 2, 6, PALETTE.carTire);
  fillRect(setPixel, 7, 3, 18, 26, PALETTE.outline);
  fillRect(setPixel, 8, 4, 16, 24, PALETTE.carBlue);
  fillRect(setPixel, 10, 10, 12, 12, PALETTE.carBlueDark);
  fillRect(setPixel, 10, 7, 12, 4, PALETTE.carGlass);
  fillRect(setPixel, 10, 21, 12, 3, PALETTE.carGlass);
  fillRect(setPixel, 8, 3, 3, 1, PALETTE.carHeadlight);
  fillRect(setPixel, 21, 3, 3, 1, PALETTE.carHeadlight);
  fillRect(setPixel, 8, 28, 3, 1, PALETTE.carTaillight);
  fillRect(setPixel, 21, 28, 3, 1, PALETTE.carTaillight);
}

// 5. Silver Car
function drawCarSilver(setPixel: any) {
  drawAsphalt(setPixel);
  fillRect(setPixel, 6, 4, 20, 26, [20, 22, 28, 160]);
  fillRect(setPixel, 5, 6, 2, 6, PALETTE.carTire);
  fillRect(setPixel, 25, 6, 2, 6, PALETTE.carTire);
  fillRect(setPixel, 5, 20, 2, 6, PALETTE.carTire);
  fillRect(setPixel, 25, 20, 2, 6, PALETTE.carTire);
  fillRect(setPixel, 7, 3, 18, 26, PALETTE.outline);
  fillRect(setPixel, 8, 4, 16, 24, PALETTE.carSilver);
  fillRect(setPixel, 10, 10, 12, 12, PALETTE.carSilverDark);
  fillRect(setPixel, 10, 7, 12, 4, PALETTE.carGlass);
  fillRect(setPixel, 10, 21, 12, 3, PALETTE.carGlass);
  fillRect(setPixel, 8, 3, 3, 1, PALETTE.carHeadlight);
  fillRect(setPixel, 21, 3, 3, 1, PALETTE.carHeadlight);
  fillRect(setPixel, 8, 28, 3, 1, PALETTE.carTaillight);
  fillRect(setPixel, 21, 28, 3, 1, PALETTE.carTaillight);
}

// 6. Yellow Car
function drawCarYellow(setPixel: any) {
  drawAsphalt(setPixel);
  fillRect(setPixel, 6, 4, 20, 26, [20, 22, 28, 160]);
  fillRect(setPixel, 5, 6, 2, 6, PALETTE.carTire);
  fillRect(setPixel, 25, 6, 2, 6, PALETTE.carTire);
  fillRect(setPixel, 5, 20, 2, 6, PALETTE.carTire);
  fillRect(setPixel, 25, 20, 2, 6, PALETTE.carTire);
  fillRect(setPixel, 7, 3, 18, 26, PALETTE.outline);
  fillRect(setPixel, 8, 4, 16, 24, PALETTE.carYellow);
  fillRect(setPixel, 10, 10, 12, 12, PALETTE.carYellowDark);
  fillRect(setPixel, 10, 7, 12, 4, PALETTE.carGlass);
  fillRect(setPixel, 10, 21, 12, 3, PALETTE.carGlass);
  fillRect(setPixel, 8, 3, 3, 1, PALETTE.carHeadlight);
  fillRect(setPixel, 21, 3, 3, 1, PALETTE.carHeadlight);
  fillRect(setPixel, 8, 28, 3, 1, PALETTE.carTaillight);
  fillRect(setPixel, 21, 28, 3, 1, PALETTE.carTaillight);
}

// 7. Tree in Planter (ornamental tree with concrete planter box)
function drawTreePlanter(setPixel: any) {
  // Planter base outline & fill
  fillRect(setPixel, 6, 18, 20, 12, PALETTE.outline);
  fillRect(setPixel, 7, 19, 18, 10, PALETTE.planterStone);
  fillRect(setPixel, 8, 20, 16, 2, PALETTE.dirt);
  // Tree trunk
  fillRect(setPixel, 14, 12, 4, 8, PALETTE.outline);
  fillRect(setPixel, 15, 12, 2, 8, PALETTE.woodDark);
  // Lush circular canopy
  fillRect(setPixel, 6, 2, 20, 14, PALETTE.outline);
  fillRect(setPixel, 7, 3, 18, 12, PALETTE.grassDark);
  fillRect(setPixel, 9, 4, 14, 10, PALETTE.grassMid);
  fillRect(setPixel, 11, 5, 8, 6, PALETTE.grassLight);
}

// 8. Wooden Park Bench
function drawBench(setPixel: any) {
  // Shadow
  fillRect(setPixel, 4, 22, 24, 6, [30, 35, 45, 120]);
  // Cast iron legs
  fillRect(setPixel, 5, 16, 3, 10, PALETTE.ironLegs);
  fillRect(setPixel, 24, 16, 3, 10, PALETTE.ironLegs);
  // Wood backrest slats
  fillRect(setPixel, 4, 8, 24, 3, PALETTE.outline);
  fillRect(setPixel, 5, 9, 22, 2, PALETTE.woodMid);
  fillRect(setPixel, 4, 12, 24, 3, PALETTE.outline);
  fillRect(setPixel, 5, 13, 22, 2, PALETTE.woodMid);
  // Wood seat planks
  fillRect(setPixel, 3, 16, 26, 4, PALETTE.outline);
  fillRect(setPixel, 4, 17, 24, 2, PALETTE.woodLight);
}

// 9. Flower Bed Planter
function drawFlowerBed(setPixel: any) {
  fillRect(setPixel, 2, 6, 28, 20, PALETTE.outline);
  fillRect(setPixel, 3, 7, 26, 18, PALETTE.planterStone);
  fillRect(setPixel, 5, 9, 22, 14, PALETTE.dirt);
  // Flowers clusters
  const flowers = [
    { x: 7, y: 11, c: PALETTE.flowerRed },
    { x: 13, y: 11, c: PALETTE.flowerYellow },
    { x: 19, y: 11, c: PALETTE.flowerPurple },
    { x: 23, y: 12, c: PALETTE.flowerWhite },
    { x: 9, y: 16, c: PALETTE.flowerYellow },
    { x: 15, y: 17, c: PALETTE.flowerRed },
    { x: 21, y: 16, c: PALETTE.flowerPurple },
  ];
  for (const f of flowers) {
    fillRect(setPixel, f.x, f.y, 4, 4, f.c);
    setPixel(f.x + 1, f.y + 1, PALETTE.flowerCenter);
  }
}

// 10. Stone Footpath Tile
function drawStonePath(setPixel: any) {
  // Light sandy earth background
  fillRect(setPixel, 0, 0, 32, 32, [180, 170, 150, 255]);
  // Cobblestone slabs
  const stones = [
    { x: 2, y: 2, w: 12, h: 10 },
    { x: 16, y: 2, w: 14, h: 8 },
    { x: 2, y: 14, w: 10, h: 14 },
    { x: 14, y: 12, w: 15, h: 8 },
    { x: 14, y: 22, w: 15, h: 8 },
  ];
  for (const s of stones) {
    fillRect(setPixel, s.x, s.y, s.w, s.h, PALETTE.stoneDark);
    fillRect(setPixel, s.x + 1, s.y + 1, s.w - 2, s.h - 2, PALETTE.stoneMid);
    fillRect(setPixel, s.x + 2, s.y + 2, Math.max(1, s.w - 5), Math.max(1, s.h - 5), PALETTE.stoneLight);
  }
}

// 11. Park Fountain
function drawFountain(setPixel: any) {
  // Circular stone basin
  fillRect(setPixel, 2, 2, 28, 28, PALETTE.outline);
  fillRect(setPixel, 3, 3, 26, 26, PALETTE.stoneMid);
  fillRect(setPixel, 5, 5, 22, 22, PALETTE.waterDeep);
  fillRect(setPixel, 7, 7, 18, 18, PALETTE.waterMid);
  // Center spout & spray
  fillRect(setPixel, 13, 13, 6, 6, PALETTE.stoneLight);
  fillRect(setPixel, 14, 14, 4, 4, PALETTE.waterFoam);
  setPixel(15, 10, PALETTE.waterFoam);
  setPixel(16, 10, PALETTE.waterFoam);
  setPixel(10, 15, PALETTE.waterFoam);
  setPixel(21, 15, PALETTE.waterFoam);
}

// 12. Animated Canal Water Frame 1
function drawWaterCanal1(setPixel: any) {
  fillRect(setPixel, 0, 0, 32, 32, PALETTE.waterDeep);
  // Water current waves
  fillRect(setPixel, 2, 4, 12, 2, PALETTE.waterMid);
  fillRect(setPixel, 18, 8, 11, 2, PALETTE.waterLight);
  fillRect(setPixel, 4, 14, 15, 2, PALETTE.waterMid);
  fillRect(setPixel, 22, 18, 8, 2, PALETTE.waterLight);
  fillRect(setPixel, 6, 24, 14, 2, PALETTE.waterMid);
  fillRect(setPixel, 12, 28, 12, 2, PALETTE.waterLight);
}

// 13. Animated Canal Water Frame 2 (Shifted wave ripples)
function drawWaterCanal2(setPixel: any) {
  fillRect(setPixel, 0, 0, 32, 32, PALETTE.waterDeep);
  // Shifted wave ripples
  fillRect(setPixel, 6, 6, 14, 2, PALETTE.waterLight);
  fillRect(setPixel, 2, 11, 10, 2, PALETTE.waterMid);
  fillRect(setPixel, 16, 16, 14, 2, PALETTE.waterLight);
  fillRect(setPixel, 8, 21, 12, 2, PALETTE.waterMid);
  fillRect(setPixel, 20, 26, 10, 2, PALETTE.waterLight);
  fillRect(setPixel, 2, 29, 11, 2, PALETTE.waterMid);
}

// 14. Stone Bridge / Stepping Stones
function drawBridgeStone(setPixel: any) {
  drawWaterCanal1(setPixel);
  // Bridge stone arch across canal
  fillRect(setPixel, 4, 2, 24, 28, PALETTE.outline);
  fillRect(setPixel, 5, 3, 22, 26, PALETTE.stoneDark);
  fillRect(setPixel, 7, 4, 18, 24, PALETTE.stoneMid);
  // Planks / paving
  for (let y = 6; y < 28; y += 5) {
    fillRect(setPixel, 7, y, 18, 1, PALETTE.stoneLight);
  }
}

const OUTDOOR_SPRITES = [
  { name: 'asphalt_32.png',       draw: drawAsphalt },
  { name: 'parking_line_32.png',  draw: drawParkingLine },
  { name: 'car_red_32.png',       draw: drawCarRed },
  { name: 'car_blue_32.png',      draw: drawCarBlue },
  { name: 'car_silver_32.png',    draw: drawCarSilver },
  { name: 'car_yellow_32.png',    draw: drawCarYellow },
  { name: 'tree_planter_32.png',  draw: drawTreePlanter },
  { name: 'bench_wood_32.png',    draw: drawBench },
  { name: 'flower_bed_32.png',    draw: drawFlowerBed },
  { name: 'stone_path_32.png',    draw: drawStonePath },
  { name: 'fountain_32.png',      draw: drawFountain },
  { name: 'water_canal_1_32.png', draw: drawWaterCanal1 },
  { name: 'water_canal_2_32.png', draw: drawWaterCanal2 },
  { name: 'bridge_stone_32.png',  draw: drawBridgeStone },
];

for (const s of OUTDOOR_SPRITES) {
  const png = create32x32PNG(s.draw);
  fs.writeFileSync(path.join(OUT_DIR, s.name), PNG.sync.write(png));
}
console.log(`[outdoor] Generated ${OUTDOOR_SPRITES.length} outdoor sprites in ${OUT_DIR}`);

// Combine into single tileset strip (16 cols x 1 row)
const tilesetPng = new PNG({ width: 16 * 32, height: 32 });
for (let i = 0; i < 16 * 32 * 32 * 4; i++) tilesetPng.data[i] = 0;

for (let i = 0; i < OUTDOOR_SPRITES.length; i++) {
  const spritePng = create32x32PNG(OUTDOOR_SPRITES[i].draw);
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

const tilesetDst = path.join(OUT_DIR, 'outdoor_tileset_32.png');
fs.writeFileSync(tilesetDst, PNG.sync.write(tilesetPng));
console.log(`[outdoor] Combined outdoor tileset saved to ${tilesetDst}`);
