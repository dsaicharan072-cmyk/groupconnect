import fs from 'fs';
import { PNG } from 'pngjs';

function inspectSheet(filePath: string, cols: number, rows: number, name: string) {
  const data = fs.readFileSync(filePath);
  const png = PNG.sync.read(data);
  console.log(`\n=== ${name} (${png.width}x${png.height}) ===`);
  console.log(`Expected grid: ${cols} cols x ${rows} rows`);

  let nonEmptyTiles = 0;
  const tileSamples: { col: number; row: number; id: number; opaquePixels: number }[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const startX = c * 17;
      const startY = r * 17;
      let opaque = 0;

      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const idx = ((startY + y) * png.width + (startX + x)) * 4;
          const a = png.data[idx + 3];
          if (a > 30) opaque++;
        }
      }

      const id = r * cols + c;
      if (opaque > 5) {
        nonEmptyTiles++;
        if (tileSamples.length < 20 || r % 5 === 0 && c === 0) {
          tileSamples.push({ col: c, row: r, id, opaquePixels: opaque });
        }
      }
    }
  }

  console.log(`Found ${nonEmptyTiles} non-empty 16x16 tiles.`);
}

inspectSheet('client/public/assets/kenney/rpg/Spritesheet/roguelikeSheet_transparent.png', 57, 31, 'RPG Pack');
inspectSheet('client/public/assets/kenney/indoors/Tilesheets/roguelikeIndoor_transparent.png', 27, 18, 'Indoors Pack');
inspectSheet('client/public/assets/kenney/characters/Spritesheet/roguelikeChar_transparent.png', 54, 12, 'Characters Pack');
