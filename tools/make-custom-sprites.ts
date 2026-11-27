// ============================================================
//  tools/make-custom-sprites.ts
//  Generates 16x16 pixel-art sprites for modern office items
//  missing from Kenney's medieval roguelike packs.
//  Styled with 1px dark outlines matching Kenney's aesthetic.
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
  trans:     [0, 0, 0, 0],
  outline:   [30, 30, 42, 255],     // Dark Kenney outline
  darkGrey:  [58, 62, 78, 255],
  midGrey:   [115, 122, 142, 255],
  lightGrey: [195, 202, 218, 255],
  white:     [245, 247, 255, 255],
  blueGlow:  [95, 160, 240, 255],   // Screen glow
  screenBg:  [34, 46, 68, 255],
  darkBlue:  [38, 70, 110, 255],
  cyanWater: [100, 200, 235, 220],
  redTap:    [230, 75, 75, 255],
  blueTap:   [60, 140, 230, 255],
  paper:     [240, 238, 226, 255],
  paperLine: [180, 175, 165, 255],
  woodDark:  [92, 54, 30, 255],
  woodMid:   [150, 95, 52, 255],
  greenChart:[76, 175, 80, 255],
  yellowPin: [255, 215, 0, 255],
  coffee:    [110, 65, 40, 255],
  mugCeramic:[230, 90, 80, 255],
};

function create16x16(name: string, grid: string[]): void {
  const png = new PNG({ width: 16, height: 16 });

  for (let y = 0; y < 16; y++) {
    const row = grid[y] || '';
    for (let x = 0; x < 16; x++) {
      const char = row[x] || '.';
      let col = PALETTE.trans;

      switch (char) {
        case '#': col = PALETTE.outline; break;
        case 'D': col = PALETTE.darkGrey; break;
        case 'M': col = PALETTE.midGrey; break;
        case 'L': col = PALETTE.lightGrey; break;
        case 'W': col = PALETTE.white; break;
        case 'S': col = PALETTE.screenBg; break;
        case 'G': col = PALETTE.blueGlow; break;
        case 'B': col = PALETTE.darkBlue; break;
        case 'C': col = PALETTE.cyanWater; break;
        case 'r': col = PALETTE.redTap; break;
        case 'b': col = PALETTE.blueTap; break;
        case 'P': col = PALETTE.paper; break;
        case 'p': col = PALETTE.paperLine; break;
        case 'g': col = PALETTE.greenChart; break;
        case 'Y': col = PALETTE.yellowPin; break;
        case 'F': col = PALETTE.coffee; break;
        case 'U': col = PALETTE.mugCeramic; break;
        default:  col = PALETTE.trans; break;
      }

      const idx = (y * 16 + x) * 4;
      png.data[idx]     = col[0];
      png.data[idx + 1] = col[1];
      png.data[idx + 2] = col[2];
      png.data[idx + 3] = col[3];
    }
  }

  const outPath = path.join(OUT_DIR, `${name}.png`);
  fs.writeFileSync(outPath, PNG.sync.write(png));
  console.log(`Generated: ${outPath}`);
}

// 1. Computer Monitor on stand
create16x16('monitor', [
  '................',
  '..############..',
  '..#SSSSSSSSSS#..',
  '..#SGGSSgSSSg#..',
  '..#SGGSSggggg#..',
  '..#SSSSSSSSSS#..',
  '..#SSSSWSSSSS#..',
  '..#SSSSWSSSSS#..',
  '..#SSSSSSSSSS#..',
  '..############..',
  '......####......',
  '......#MM#......',
  '.....######.....',
  '.....#LLLL#.....',
  '.....######.....',
  '................',
]);

// 2. Open Laptop
create16x16('laptop', [
  '................',
  '................',
  '....########....',
  '...#SSSSSSSS#...',
  '...#SGGSSSSS#...',
  '...#SSSSSSgS#...',
  '...#SSSSgggg#...',
  '...#SSSSSSSS#...',
  '...##########...',
  '..#LLLLLLLLLL#..',
  '..#LDDDDDDDDL#..',
  '..#LDDDDDDDDL#..',
  '..############..',
  '................',
  '................',
  '................',
]);

// 3. Water Cooler
create16x16('water_cooler', [
  '.....######.....',
  '....#CCCCCC#....',
  '....#CWWCCC#....',
  '....#CCCCCC#....',
  '....#CCCCCC#....',
  '.....######.....',
  '....#WWWWWW#....',
  '....#WMMMMW#....',
  '....#W#rb#W#....',
  '....#W....W#....',
  '....#WWWWWW#....',
  '....#LLLLLL#....',
  '....#LMMMMML#...',
  '....#LLLLLL#....',
  '....########....',
  '................',
]);

// 4. Whiteboard
create16x16('whiteboard', [
  '################',
  '#WWWWWWWWWWWWWW#',
  '#WggWWWWWWWBBBW#',
  '#WgggWWWWWBBBBW#',
  '#WWWWWWWWWWWWWW#',
  '#WBBWWWWWWrrrWW#',
  '#WBBBWWWWrrrrrW#',
  '#WWWWWWWWWWWWWW#',
  '################',
  '..#M#......#M#..',
  '..#M#......#M#..',
  '..#M#......#M#..',
  '..#M#......#M#..',
  '.####......####.',
  '.#DD#......#DD#.',
  '................',
]);

// 5. Wall Conference Screen
create16x16('conference_screen', [
  '################',
  '#SSSSSSSSSSSSSS#',
  '#SGGSSSSSSSSSgS#',
  '#SGGGSSSSSSgggg#',
  '#SGGSSSSSSggggg#',
  '#SSSSSSSSSSSSSS#',
  '#SSBBBBSSSrSSrS#',
  '#SSBBBBBSSrrrrS#',
  '#SSSSSSSSSSSSSS#',
  '#SSSSWWSSSSSSSS#',
  '#SSSSWSSSSSSSSS#',
  '#SSSSSSSSSSSSSS#',
  '################',
  '................',
  '................',
  '................',
]);

// 6. Office Printer
create16x16('printer', [
  '................',
  '.....######.....',
  '....#PPPPPP#....',
  '....#PppppP#....',
  '...##########...',
  '..#LLLLLLLLLL#..',
  '..#LMMMMMMMML#..',
  '..#L#GG#LLLLLL#.',
  '..#L####LLLLLL#.',
  '..#LLLLLLLLLL#..',
  '..#L########L#..',
  '..#L#PPPPPP#L#..',
  '..#L#PppppP#L#..',
  '..#LLLLLLLLLL#..',
  '..############..',
  '................',
]);

// 7. Paper Stack
create16x16('paper_stack', [
  '................',
  '................',
  '................',
  '......#######...',
  '.....#PPPPPPP#..',
  '....#PPPPPPP#...',
  '...#PPPPPPP#....',
  '...#PppppPP#....',
  '...#PPPPPPP#....',
  '...#PppppPP#....',
  '...#PPPPPPP#....',
  '...#########....',
  '....#DDDDD#.....',
  '.....#####......',
  '................',
  '................',
]);

// 8. Coffee Mug
create16x16('coffee_mug', [
  '................',
  '................',
  '................',
  '................',
  '.....######.....',
  '....#UUUUUU###..',
  '....#UFFFFU#.#..',
  '....#UUUUUU#.#..',
  '....#UUUUUU###..',
  '....#UUUUUU#....',
  '....#UUUUUU#....',
  '.....######.....',
  '................',
  '................',
  '................',
  '................',
]);
