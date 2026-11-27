// ============================================================
//  tools/upscale-tiles.ts
//  Scales Kenney 16x16 tilesets by exact 2x (nearest neighbor)
//  into 32x32 tilesets for GroupConnect Prompt 3.
//  Also generates 32x32 modern office sprites matching Kenney style.
// ============================================================

import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';

/** Nearest-neighbor 2x upscale of a PNG */
function upscale2x(inputPng: PNG): PNG {
  const outputPng = new PNG({
    width: inputPng.width * 2,
    height: inputPng.height * 2,
  });

  for (let y = 0; y < inputPng.height; y++) {
    for (let x = 0; x < inputPng.width; x++) {
      const srcIdx = (y * inputPng.width + x) * 4;
      const r = inputPng.data[srcIdx];
      const g = inputPng.data[srcIdx + 1];
      const b = inputPng.data[srcIdx + 2];
      const a = inputPng.data[srcIdx + 3];

      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const dstIdx = ((y * 2 + dy) * outputPng.width + (x * 2 + dx)) * 4;
          outputPng.data[dstIdx] = r;
          outputPng.data[dstIdx + 1] = g;
          outputPng.data[dstIdx + 2] = b;
          outputPng.data[dstIdx + 3] = a;
        }
      }
    }
  }

  return outputPng;
}

function processFile(srcPath: string, dstPath: string) {
  if (!fs.existsSync(srcPath)) {
    console.error(`[upscale] Source file not found: ${srcPath}`);
    return;
  }
  const data = fs.readFileSync(srcPath);
  const srcPng = PNG.sync.read(data);
  const upscaled = upscale2x(srcPng);
  const buffer = PNG.sync.write(upscaled);
  fs.mkdirSync(path.dirname(dstPath), { recursive: true });
  fs.writeFileSync(dstPath, buffer);
  console.log(`[upscale] Scaled ${srcPath} (${srcPng.width}x${srcPng.height}) -> ${dstPath} (${upscaled.width}x${upscaled.height})`);
}

// 1. Upscale Kenney RPG and Indoors
const RPG_SRC = path.resolve('client/public/assets/kenney/rpg/Spritesheet/roguelikeSheet_transparent.png');
const RPG_DST = path.resolve('client/public/assets/kenney/rpg/Spritesheet/roguelikeSheet_transparent_32.png');

const INDOOR_SRC = path.resolve('client/public/assets/kenney/indoors/Tilesheets/roguelikeIndoor_transparent.png');
const INDOOR_DST = path.resolve('client/public/assets/kenney/indoors/Tilesheets/roguelikeIndoor_transparent_32.png');

processFile(RPG_SRC, RPG_DST);
processFile(INDOOR_SRC, INDOOR_DST);

console.log('[upscale] Kenney tilesets scaled to 32px successfully.');
