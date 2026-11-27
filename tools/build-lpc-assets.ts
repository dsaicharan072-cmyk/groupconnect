// ============================================================
//  tools/build-lpc-assets.ts
//  Builds client-ready 64x64 LPC walk animation sprite sheets
//  using only CC0, CC-BY, and OGA-BY layers.
// ============================================================

import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';

const LPC_REPO = path.resolve('tools/lpc-generator');
const OUT_DIR = path.resolve('client/public/assets/lpc');

if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

// ---- PALETTE DEFINITIONS ----
const SKIN_RAMP_BASE = ['#271920', '#99423c', '#cc8665', '#e4a47c', '#f9d5ba', '#faece7'];

const SKIN_PALETTES: Record<string, string[]> = {
  ivory:   ['#271920', '#99423c', '#cc8665', '#e4a47c', '#f9d5ba', '#faece7'], // Light
  peach:   ['#2a1722', '#95381c', '#ae6b3f', '#d38b59', '#edc5a8', '#f9d5ba'], // Peach
  tan:     ['#271920', '#6a1d16', '#965b38', '#c07a4b', '#e4a47c', '#edc5a8'], // Tan
  tawny:   ['#271920', '#6a1d16', '#7f4c31', '#ae6b3f', '#d38b59', '#e4a47c'], // Olive
  bronze:  ['#000000', '#3e111a', '#442725', '#603429', '#7f4c31', '#965b38'], // Bronze
  dark:    ['#000000', '#1a1213', '#2a1614', '#3e111a', '#603429', '#7f4c31'], // Dark Brown
};

const HAIR_RAMP_BASE = ['#260d14', '#6a1108', '#a42600', '#bf4000', '#e55600', '#ff8a00'];

const HAIR_PALETTES: Record<string, string[]> = {
  black:     ['#000000', '#0f1218', '#1b192b', '#251f25', '#382b33', '#484152'],
  brown:     ['#1a1213', '#2e1f1c', '#442725', '#603429', '#6b3c2e', '#7f4c31'],
  blonde:    ['#442725', '#794117', '#a16018', '#d19428', '#f3c35f', '#fdd082'],
  chestnut:  ['#2e1f1c', '#442725', '#603429', '#7f4c31', '#ae6b3f', '#d38b59'], // Auburn / red
  gray:      ['#0f1218', '#1b192b', '#251f25', '#484152', '#6b7280', '#9ca3af'],
  ash_brown: ['#2b2511', '#40361d', '#61482c', '#75502d', '#946b44', '#ad844f'],
};

const CLOTH_RAMP_BASE = ['#281820', '#4d4a5d', '#958080', '#c4b59f', '#e5e6c7', '#ffffff'];

const CLOTH_PALETTES: Record<string, string[]> = {
  white:    ['#281820', '#4d4a5d', '#958080', '#c4b59f', '#e5e6c7', '#ffffff'],
  blue:     ['#180716', '#281e41', '#322d6a', '#3c49ad', '#466ac9', '#61a0ef'],
  navy:     ['#0d0c1d', '#131b2e', '#1c2942', '#283c5e', '#39537d', '#506e9f'],
  red:      ['#1d131e', '#400b1f', '#651117', '#82171c', '#ab1e1e', '#cd2429'],
  maroon:   ['#180a14', '#2d0c18', '#420f1b', '#5c1422', '#781c2e', '#962b3d'],
  forest:   ['#0c1514', '#10231c', '#153625', '#1d4d33', '#266744', '#378759'],
  teal:     ['#0a141b', '#10232d', '#163644', '#1e4b5d', '#28657c', '#3884a1'],
  purple:   ['#160b1c', '#291236', '#3e1a50', '#56256f', '#723490', '#924abb'],
  lavender: ['#1c1426', '#332345', '#4d3766', '#694f88', '#8b6eaf', '#ad92d4'],
  yellow:   ['#261908', '#4a2f0c', '#7a4f12', '#b37618', '#e6a120', '#ffd043'],
  charcoal: ['#0d0e12', '#181920', '#252630', '#363744', '#4c4e5e', '#67697d'],
  black:    ['#000000', '#0a0a0c', '#141418', '#1f2026', '#2d2e36', '#3f404a'],
  tan:      ['#261d15', '#443221', '#694e33', '#916e49', '#b89166', '#dec099'],
  gray:     ['#14161a', '#22252c', '#363a44', '#4e5360', '#6b7182', '#8d94a6'],
  bluegray: ['#121620', '#1f2636', '#303b50', '#44536e', '#5e7194', '#7c92bc'],
  rose:     ['#1f0e16', '#3b1625', '#5e1e36', '#85284a', '#b03964', '#d85684'],
};

// ---- COLOR MATCHING & RECOLORING ----

function hexToRgb(hex: string): [number, number, number] {
  const norm = hex.replace('#', '').toLowerCase();
  return [
    parseInt(norm.slice(0, 2), 16),
    parseInt(norm.slice(2, 4), 16),
    parseInt(norm.slice(4, 6), 16),
  ];
}

function colorDistance(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  return Math.abs(r1 - r2) + Math.abs(g1 - g2) + Math.abs(b1 - b2);
}

function recolorPNG(src: PNG, baseRamp: string[], targetRamp: string[]): PNG {
  const out = new PNG({ width: src.width, height: src.height });
  const baseColors = baseRamp.map(hexToRgb);
  const targetColors = targetRamp.map(hexToRgb);

  for (let i = 0; i < src.data.length; i += 4) {
    const a = src.data[i + 3];
    if (a === 0) {
      out.data[i] = 0;
      out.data[i + 1] = 0;
      out.data[i + 2] = 0;
      out.data[i + 3] = 0;
      continue;
    }

    const r = src.data[i];
    const g = src.data[i + 1];
    const b = src.data[i + 2];

    // Find closest match in base ramp
    let bestDist = 45; // Match threshold
    let bestIdx = -1;

    for (let c = 0; c < baseColors.length; c++) {
      const [br, bg, bb] = baseColors[c];
      const d = colorDistance(r, g, b, br, bg, bb);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = c;
      }
    }

    if (bestIdx !== -1) {
      const [tr, tg, tb] = targetColors[bestIdx];
      out.data[i] = tr;
      out.data[i + 1] = tg;
      out.data[i + 2] = tb;
      out.data[i + 3] = a;
    } else {
      out.data[i] = r;
      out.data[i + 1] = g;
      out.data[i + 2] = b;
      out.data[i + 3] = a;
    }
  }

  return out;
}

function compositeOver(base: PNG, overlay: PNG): PNG {
  const out = new PNG({ width: base.width, height: base.height });
  base.data.copy(out.data);

  for (let i = 0; i < overlay.data.length; i += 4) {
    const overA = overlay.data[i + 3] / 255;
    if (overA === 0) continue;

    const baseA = out.data[i + 3] / 255;
    const finalA = overA + baseA * (1 - overA);

    if (finalA > 0) {
      out.data[i] = Math.round((overlay.data[i] * overA + out.data[i] * baseA * (1 - overA)) / finalA);
      out.data[i + 1] = Math.round((overlay.data[i + 1] * overA + out.data[i + 1] * baseA * (1 - overA)) / finalA);
      out.data[i + 2] = Math.round((overlay.data[i + 2] * overA + out.data[i + 2] * baseA * (1 - overA)) / finalA);
      out.data[i + 3] = Math.round(finalA * 255);
    }
  }

  return out;
}

function cropFrame(src: PNG, fx: number, fy: number, fw = 64, fh = 64): PNG {
  const out = new PNG({ width: fw, height: fh });
  for (let y = 0; y < fh; y++) {
    for (let x = 0; x < fw; x++) {
      const srcIdx = ((fy + y) * src.width + (fx + x)) * 4;
      const dstIdx = (y * fw + x) * 4;
      out.data[dstIdx] = src.data[srcIdx];
      out.data[dstIdx + 1] = src.data[srcIdx + 1];
      out.data[dstIdx + 2] = src.data[srcIdx + 2];
      out.data[dstIdx + 3] = src.data[srcIdx + 3];
    }
  }
  return out;
}

// ---- CREDITS COLLECTOR ----
const creditsList: Array<{ item: string; license: string; authors: string[] }> = [];

function registerCredit(item: string, license: string, authors: string[]) {
  creditsList.push({ item, license, authors });
}

// 1. BUILD BODY SHEETS (Male and Female x 6 skin tones)
console.log('[LPC] Building body sheets for 6 skin tones...');
registerCredit('LPC Male & Female Character Bases', 'OGA-BY 3.0', [
  'Stephen Challener (Redshrike)',
  'Johannes Sjölund (wulax)',
  'ElizaWy',
  'JaidynReiman',
]);

const maleBodySrc = PNG.sync.read(fs.readFileSync(path.join(LPC_REPO, 'spritesheets/body/bodies/male/walk.png')));
const femaleBodySrc = PNG.sync.read(fs.readFileSync(path.join(LPC_REPO, 'spritesheets/body/bodies/female/walk.png')));

for (const [skinKey, targetRamp] of Object.entries(SKIN_PALETTES)) {
  const maleSkin = recolorPNG(maleBodySrc, SKIN_RAMP_BASE, targetRamp);
  const femaleSkin = recolorPNG(femaleBodySrc, SKIN_RAMP_BASE, targetRamp);

  fs.writeFileSync(path.join(OUT_DIR, `body_male_${skinKey}.png`), PNG.sync.write(maleSkin));
  fs.writeFileSync(path.join(OUT_DIR, `body_female_${skinKey}.png`), PNG.sync.write(femaleSkin));
}

// 2. BUILD HAIRSTYLES (8 Safe styles x 6 hair colors)
console.log('[LPC] Building hairstyles...');
const HAIRSTYLES_CONFIG = [
  { id: 'short',       name: 'Short Crew',      path: 'hair/plain/adult/walk.png',        license: 'OGA-BY 3.0', authors: ['Redshrike', 'wulax'] },
  { id: 'buzzcut',     name: 'Buzzcut',         path: 'hair/buzzcut/adult/walk.png',      license: 'OGA-BY 3.0', authors: ['ElizaWy'] },
  { id: 'bob',         name: 'Bob',             path: 'hair/bob/adult/walk.png',          license: 'CC0',        authors: ['bluecarrot16'] },
  { id: 'side_part',   name: 'Side Part',       path: 'hair/bob_side_part/adult/walk.png', license: 'CC0',        authors: ['bluecarrot16'] },
  { id: 'afro',        name: 'Afro',            path: 'hair/afro/adult/walk.png',         license: 'CC0',        authors: ['bluecarrot16'] },
  { id: 'curtains',    name: 'Curtains',        path: 'hair/curtains/adult/walk.png',     license: 'CC-BY 3.0',  authors: ['ElizaWy'] },
  { id: 'curly_short', name: 'Curly Short',     path: 'hair/curly_short/adult/walk.png',  license: 'OGA-BY 3.0', authors: ['ElizaWy'] },
  { id: 'bedhead',     name: 'Casual Bedhead',  path: 'hair/bedhead/adult/walk.png',      license: 'CC0',        authors: ['ElizaWy'] },
  { id: 'cornrows',    name: 'Cornrows',        path: 'hair/cornrows/adult/walk.png',     license: 'CC0',        authors: ['bluecarrot16'] },
];

for (const h of HAIRSTYLES_CONFIG) {
  registerCredit(`Hairstyle: ${h.name}`, h.license, h.authors);
  const hairFilePath = path.join(LPC_REPO, 'spritesheets', h.path);
  if (!fs.existsSync(hairFilePath)) {
    console.warn(`[LPC] Hair file not found: ${hairFilePath}`);
    continue;
  }
  const hairSrc = PNG.sync.read(fs.readFileSync(hairFilePath));

  for (const [colorKey, targetRamp] of Object.entries(HAIR_PALETTES)) {
    const recoloredHair = recolorPNG(hairSrc, HAIR_RAMP_BASE, targetRamp);
    fs.writeFileSync(path.join(OUT_DIR, `hair_${h.id}_${colorKey}.png`), PNG.sync.write(recoloredHair));
  }
}

// 3. BUILD 16 OUTFITS (Male & Female + Clothing-only Thumbnails)
console.log('[LPC] Building 12 formal office outfits...');

interface OutfitDef {
  id: string;
  name: string;
  top: { file: string; color: string; authors: string[]; license: string };
  bottom: { file: string; color: string; authors: string[]; license: string };
  shoes: { file: string; color: string; authors: string[]; license: string };
  vest?: { file: string; color: string; authors: string[]; license: string };
  tie?: { file: string; color: string; authors: string[]; license: string };
}

const OUTFITS: OutfitDef[] = [
  {
    id: 'formal_navy_suit_tie',
    name: 'Navy Business Suit & Silk Tie',
    top: { file: 'torso/clothes/longsleeve/longsleeve2_buttoned', color: 'white', authors: ['ElizaWy'], license: 'OGA-BY 3.0' },
    vest: { file: 'torso/clothes/vest', color: 'navy', authors: ['bluecarrot16'], license: 'CC0' },
    tie: { file: 'neck/tie/necktie', color: 'blue', authors: ['bluecarrot16'], license: 'CC0' },
    bottom: { file: 'legs/formal', color: 'navy', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
    shoes: { file: 'feet/shoes/basic', color: 'black', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
  },
  {
    id: 'formal_charcoal_suit_tie',
    name: 'Charcoal Executive Suit & Red Tie',
    top: { file: 'torso/clothes/longsleeve/longsleeve2_buttoned', color: 'white', authors: ['ElizaWy'], license: 'OGA-BY 3.0' },
    vest: { file: 'torso/clothes/vest', color: 'charcoal', authors: ['bluecarrot16'], license: 'CC0' },
    tie: { file: 'neck/tie/necktie', color: 'maroon', authors: ['bluecarrot16'], license: 'CC0' },
    bottom: { file: 'legs/formal', color: 'charcoal', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
    shoes: { file: 'feet/shoes/basic', color: 'black', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
  },
  {
    id: 'formal_black_tuxedo',
    name: 'Black Formal Tuxedo Suit',
    top: { file: 'torso/clothes/longsleeve/longsleeve2_buttoned', color: 'white', authors: ['ElizaWy'], license: 'OGA-BY 3.0' },
    vest: { file: 'torso/clothes/vest', color: 'black', authors: ['bluecarrot16'], license: 'CC0' },
    tie: { file: 'neck/tie/necktie', color: 'black', authors: ['bluecarrot16'], license: 'CC0' },
    bottom: { file: 'legs/formal', color: 'black', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
    shoes: { file: 'feet/shoes/basic', color: 'black', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
  },
  {
    id: 'formal_pinstripe_suit',
    name: 'Executive Pinstripe Suit',
    top: { file: 'torso/clothes/longsleeve/longsleeve2_buttoned', color: 'white', authors: ['ElizaWy'], license: 'OGA-BY 3.0' },
    vest: { file: 'torso/clothes/vest', color: 'charcoal', authors: ['bluecarrot16'], license: 'CC0' },
    bottom: { file: 'legs/formal_striped', color: 'charcoal', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
    shoes: { file: 'feet/shoes/basic', color: 'black', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
  },
  {
    id: 'formal_white_shirt_slacks',
    name: 'White Oxford Shirt & Charcoal Slacks',
    top: { file: 'torso/clothes/longsleeve/longsleeve2_buttoned', color: 'white', authors: ['ElizaWy'], license: 'OGA-BY 3.0' },
    bottom: { file: 'legs/formal', color: 'charcoal', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
    shoes: { file: 'feet/shoes/basic', color: 'black', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
  },
  {
    id: 'formal_blue_shirt_slacks',
    name: 'Sky Blue Dress Shirt & Navy Slacks',
    top: { file: 'torso/clothes/longsleeve/longsleeve2_buttoned', color: 'blue', authors: ['ElizaWy'], license: 'OGA-BY 3.0' },
    bottom: { file: 'legs/formal', color: 'navy', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
    shoes: { file: 'feet/shoes/basic', color: 'charcoal', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
  },
  {
    id: 'formal_blazer_khakis',
    name: 'Navy Blazer & Tailored Khakis',
    top: { file: 'torso/clothes/longsleeve/longsleeve2_cardigan', color: 'navy', authors: ['ElizaWy'], license: 'OGA-BY 3.0' },
    bottom: { file: 'legs/formal', color: 'tan', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
    shoes: { file: 'feet/shoes/basic', color: 'charcoal', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
  },
  {
    id: 'formal_maroon_blazer_slacks',
    name: 'Maroon Executive Blazer & Black Slacks',
    top: { file: 'torso/clothes/longsleeve/longsleeve2_cardigan', color: 'maroon', authors: ['ElizaWy'], license: 'OGA-BY 3.0' },
    bottom: { file: 'legs/formal', color: 'black', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
    shoes: { file: 'feet/shoes/basic', color: 'black', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
  },
  {
    id: 'formal_pencil_skirt_white_blouse',
    name: 'White Blouse & Black Pencil Skirt',
    top: { file: 'torso/clothes/longsleeve/longsleeve2_buttoned', color: 'white', authors: ['ElizaWy'], license: 'OGA-BY 3.0' },
    bottom: { file: 'legs/skirts/straight', color: 'black', authors: ['wulax', 'ElizaWy'], license: 'OGA-BY 3.0' },
    shoes: { file: 'feet/shoes/basic', color: 'black', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
  },
  {
    id: 'formal_pencil_skirt_navy_blouse',
    name: 'Navy Blouse & Formal Skirt Suit',
    top: { file: 'torso/clothes/longsleeve/longsleeve2_buttoned', color: 'blue', authors: ['ElizaWy'], license: 'OGA-BY 3.0' },
    bottom: { file: 'legs/skirts/straight', color: 'navy', authors: ['wulax', 'ElizaWy'], license: 'OGA-BY 3.0' },
    shoes: { file: 'feet/shoes/basic', color: 'black', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
  },
  {
    id: 'formal_gray_cardigan_slacks',
    name: 'Slate Cardigan & Formal Slacks',
    top: { file: 'torso/clothes/longsleeve/longsleeve2_cardigan', color: 'gray', authors: ['ElizaWy'], license: 'OGA-BY 3.0' },
    bottom: { file: 'legs/formal', color: 'charcoal', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
    shoes: { file: 'feet/shoes/basic', color: 'black', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
  },
  {
    id: 'formal_lavender_blouse_skirt',
    name: 'Lavender Silk Blouse & Formal Skirt',
    top: { file: 'torso/clothes/longsleeve/longsleeve2_buttoned', color: 'lavender', authors: ['ElizaWy'], license: 'OGA-BY 3.0' },
    bottom: { file: 'legs/skirts/straight', color: 'charcoal', authors: ['wulax', 'ElizaWy'], license: 'OGA-BY 3.0' },
    shoes: { file: 'feet/shoes/basic', color: 'black', authors: ['wulax', 'Redshrike'], license: 'OGA-BY 3.0' },
  },
];

function loadLayer(baseRel: string, body: 'male' | 'female'): PNG | null {
  const bodyVariants = body === 'female' ? ['female', 'thin', 'male'] : ['male', 'adult', 'thin'];
  const candidates: string[] = [];
  for (const v of bodyVariants) {
    candidates.push(path.join(LPC_REPO, 'spritesheets', baseRel, v, 'walk.png'));
    candidates.push(path.join(LPC_REPO, 'spritesheets', baseRel, 'walk.png'));
    candidates.push(path.join(LPC_REPO, 'spritesheets', baseRel, 'adult', 'walk.png'));
  }
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      return PNG.sync.read(fs.readFileSync(c));
    }
  }
  return null;
}

const outfitThumbnails: Record<string, string> = {};

for (const o of OUTFITS) {
  registerCredit(`Outfit: ${o.name} (Top)`, o.top.license, o.top.authors);
  registerCredit(`Outfit: ${o.name} (Bottom)`, o.bottom.license, o.bottom.authors);
  registerCredit(`Outfit: ${o.name} (Shoes)`, o.shoes.license, o.shoes.authors);
  if (o.tie) registerCredit(`Outfit: ${o.name} (Tie)`, o.tie.license, o.tie.authors);
  if (o.vest) registerCredit(`Outfit: ${o.name} (Vest)`, o.vest.license, o.vest.authors);

  for (const body of ['male', 'female'] as const) {
    const emptySheet = new PNG({ width: 576, height: 256 });
    for (let i = 0; i < emptySheet.data.length; i++) emptySheet.data[i] = 0;

    let composed = emptySheet;

    // 1. Shoes
    const shoesRaw = loadLayer(o.shoes.file, body);
    if (shoesRaw) {
      const recolored = recolorPNG(shoesRaw, CLOTH_RAMP_BASE, CLOTH_PALETTES[o.shoes.color] || CLOTH_PALETTES.black);
      composed = compositeOver(composed, recolored);
    }

    // 2. Bottom (formal slacks or skirt)
    const bottomRaw = loadLayer(o.bottom.file, body);
    if (bottomRaw) {
      const recolored = recolorPNG(bottomRaw, CLOTH_RAMP_BASE, CLOTH_PALETTES[o.bottom.color] || CLOTH_PALETTES.blue);
      composed = compositeOver(composed, recolored);
    }

    // 3. Top (shirt or blouse)
    const topRaw = loadLayer(o.top.file, body);
    if (topRaw) {
      const recolored = recolorPNG(topRaw, CLOTH_RAMP_BASE, CLOTH_PALETTES[o.top.color] || CLOTH_PALETTES.blue);
      composed = compositeOver(composed, recolored);
    }

    // 4. Tie (optional)
    if (o.tie) {
      const tieRaw = loadLayer(o.tie.file, body);
      if (tieRaw) {
        const recolored = recolorPNG(tieRaw, CLOTH_RAMP_BASE, CLOTH_PALETTES[o.tie.color] || CLOTH_PALETTES.blue);
        composed = compositeOver(composed, recolored);
      }
    }

    // 5. Vest / Blazer layer (optional)
    if (o.vest) {
      const vestRaw = loadLayer(o.vest.file, body);
      if (vestRaw) {
        const recolored = recolorPNG(vestRaw, CLOTH_RAMP_BASE, CLOTH_PALETTES[o.vest.color] || CLOTH_PALETTES.navy);
        composed = compositeOver(composed, recolored);
      }
    }

    // Save full outfit walk spritesheet
    const outfitFilename = `outfit_${o.id}_${body}.png`;
    fs.writeFileSync(path.join(OUT_DIR, outfitFilename), PNG.sync.write(composed));

    // If male, generate clothing-only thumbnail (frame 0 of row 2: front-facing idle)
    if (body === 'male') {
      const thumb = cropFrame(composed, 0, 128, 64, 64);
      const thumbFilename = `thumb_${o.id}.png`;
      fs.writeFileSync(path.join(OUT_DIR, thumbFilename), PNG.sync.write(thumb));
      outfitThumbnails[o.id] = `/assets/lpc/${thumbFilename}`;
    }
  }
}

console.log('[LPC] Generated all formal outfits and clothing-only thumbnails.');

// 4. WRITE CREDITS & MANIFEST
const uniqueCredits = new Map<string, { license: string; authors: Set<string> }>();
for (const c of creditsList) {
  if (!uniqueCredits.has(c.item)) {
    uniqueCredits.set(c.item, { license: c.license, authors: new Set(c.authors) });
  } else {
    for (const a of c.authors) uniqueCredits.get(c.item)!.authors.add(a);
  }
}

let creditsMd = `# Universal LPC Spritesheet Character Generator — Layer Credits

All character body, hair, and clothing layers used in GroupConnect are strictly licensed under permissive **CC0, CC-BY, or OGA-BY** licenses. No CC-BY-SA or GPL layers are included.

| Asset Layer | License | Contributing Authors |
|-------------|---------|----------------------|
`;

for (const [item, info] of uniqueCredits.entries()) {
  creditsMd += `| ${item} | ${info.license} | ${Array.from(info.authors).join(', ')} |\n`;
}

creditsMd += `
---
Original project: https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator
`;

fs.writeFileSync(path.resolve('CREDITS_LPC.md'), creditsMd);
console.log('[LPC] Saved CREDITS_LPC.md');

// Generate TypeScript Manifest
const manifestTs = `// ============================================================
//  client/src/game/lpcManifest.ts
//  Manifest of Universal LPC Character Layers (CC0, CC-BY, OGA-BY)
//  Generated by tools/build-lpc-assets.ts
// ============================================================

export type LPCBodyType = 'male' | 'female';

export interface LPCOption {
  id: string;
  label: string;
}

export interface LPCOutfitOption extends LPCOption {
  thumbUrl: string;
}

export const LPC_BODY_TYPES: LPCOption[] = [
  { id: 'male',   label: 'Masculine' },
  { id: 'female', label: 'Feminine' },
];

export const LPC_SKIN_TONES: LPCOption[] = [
  { id: 'ivory',  label: 'Light Ivory' },
  { id: 'peach',  label: 'Fair Peach' },
  { id: 'tan',    label: 'Warm Tan' },
  { id: 'tawny',  label: 'Olive' },
  { id: 'bronze', label: 'Bronze' },
  { id: 'dark',   label: 'Deep Brown' },
];

export const LPC_HAIRSTYLES: LPCOption[] = ${JSON.stringify(
  HAIRSTYLES_CONFIG.map((h) => ({ id: h.id, label: h.name })),
  null,
  2
)};

export const LPC_HAIR_COLORS: LPCOption[] = [
  { id: 'black',     label: 'Black' },
  { id: 'brown',     label: 'Dark Brown' },
  { id: 'blonde',    label: 'Blonde' },
  { id: 'chestnut',  label: 'Auburn / Red' },
  { id: 'ash_brown', label: 'Ash Brown' },
  { id: 'gray',      label: 'Silver Gray' },
];

export const LPC_OUTFITS: LPCOutfitOption[] = ${JSON.stringify(
  OUTFITS.map((o) => ({
    id: o.id,
    label: o.name,
    thumbUrl: outfitThumbnails[o.id] || `/assets/lpc/thumb_${o.id}.png`,
  })),
  null,
  2
)};

export interface LPCAppearance {
  body: LPCBodyType;
  skin: string;
  hair: string;
  hairColor: string;
  outfit: string;
}

export const DEFAULT_LPC_APPEARANCE: LPCAppearance = {
  body: 'male',
  skin: 'ivory',
  hair: 'short',
  hairColor: 'brown',
  outfit: 'formal_navy_suit_tie',
};

export function sanitizeAppearance(app: any): LPCAppearance {
  if (!app || typeof app !== 'object') return { ...DEFAULT_LPC_APPEARANCE };

  const body = (app.body === 'female' ? 'female' : 'male') as LPCBodyType;
  const skin = LPC_SKIN_TONES.some((s) => s.id === app.skin) ? app.skin : DEFAULT_LPC_APPEARANCE.skin;
  const hair = LPC_HAIRSTYLES.some((h) => h.id === app.hair) ? app.hair : DEFAULT_LPC_APPEARANCE.hair;
  const hairColor = LPC_HAIR_COLORS.some((c) => c.id === app.hairColor) ? app.hairColor : DEFAULT_LPC_APPEARANCE.hairColor;
  const outfit = LPC_OUTFITS.some((o) => o.id === app.outfit) ? app.outfit : DEFAULT_LPC_APPEARANCE.outfit;

  return { body, skin, hair, hairColor, outfit };
}
`;

fs.writeFileSync(path.resolve('client/src/game/lpcManifest.ts'), manifestTs);
fs.writeFileSync(path.resolve('server/src/shared/lpcManifest.ts'), manifestTs);
console.log('[LPC] Generated client and server lpcManifest.ts');
