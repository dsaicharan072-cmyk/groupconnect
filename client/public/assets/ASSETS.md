# GroupConnect — Asset Manifest & Inspection Report

## Overview
This visual overhaul transitions GroupConnect from runtime code-drawn graphics to authentic CC0 pixel-art tilesets and sprite sheets created by [Kenney.nl](https://kenney.nl) plus custom matching 16x16 sprites.

- **Base Tile Resolution:** 16 × 16 pixels (with 1px spacing in master sheets).
- **License:** CC0 1.0 Universal (Public Domain) — safe for commercial use and repository distribution.
- **Credit Line:** `Art: Kenney.nl (CC0) and project-made sprites`

---

## 1. Kenney Asset Packs Used

### A. Roguelike / RPG Pack (`client/public/assets/kenney/rpg/`)
- **Master Sheet:** `Spritesheet/roguelikeSheet_transparent.png` (968 × 526 px, 57 cols × 31 rows = 1,767 tiles).
- **Usage:**
  - **Floors:**
    - Open Office & Manager's Office: Polished wood plank tiles (tile ID 120, 121, 698, 699, 700).
    - Conference Room: Patterned slate / woven carpet tiles (tile ID 586, 643, 923, 924, 981).
    - Lounge: Warm geometric woven rug (tile ID 982, 983, 984, 1037, 1038, 1039).
    - Pantry / Kitchen: Checkerboard ceramic tile floor (tile ID 757, 758, 759).
  - **Walls:**
    - Full-face interior wall tiles featuring top caps, shaded front faces, baseboards, corners, T-junctions, and end caps (tile IDs 869, 870, 872, 873, 874, 875, etc.).
    - Wooden door frames and open doorway portals (tile IDs 283, 621, 898).
  - **Decor:**
    - Potted plants (ferns, shrubs in pots), bookshelves, wall clocks, and notice boards.

### B. Roguelike Indoors Pack (`client/public/assets/kenney/indoors/`)
- **Master Sheet:** `Tilesheets/roguelikeIndoor_transparent.png` (458 × 305 px, 27 cols × 18 rows = 486 tiles).
- **Usage:**
  - **Desks & Tables:** Oak office desks, meeting table segments, coffee tables, round lounge tables.
  - **Chairs & Sofas:** Padded office chairs, armchairs, 2-seat and 3-seat modular sofas.
  - **Storage & Shelves:** Filing cabinets, tall bookshelves, credenzas.
  - **Pantry & Kitchen:** Kitchen counter, sink, refrigerator, coffee counter.

### C. Roguelike Characters Pack (`client/public/assets/kenney/characters/`)
- **Master Sheet:** `Spritesheet/roguelikeChar_transparent.png` (918 × 203 px, 54 cols × 12 rows = 648 tiles).
- **Honest Inspection Finding:**
  - The character sheet contains **421 pre-made complete character sprites** (diverse skin tones, business suits, casual shirts, ties, dresses, and colors), rather than separated body/hair/clothing layer files.
  - **Implementation Strategy:** We curate 16 distinct modern-office avatars (spanning diverse genders, skin tones, and professional/casual outfits) with thumbnail previews in the avatar customizer.
  - **Walk Animation:** Because the CC0 pack does not include walk cycle sub-frames, walking is animated dynamically using an authentic micro-bob, subtle squash/stretch, foot drop-shadow, and directional horizontal flipping.

---

## 2. Gaps & Custom Project-Made Sprites (`client/public/assets/custom/`)

### Honest Report of Missing Modern Office Assets
Kenney's packs are medieval/fantasy-themed roguelike tiles. Consequently, essential modern technology and contemporary office equipment were completely missing from the pack:
- ❌ Computer monitors & displays
- ❌ Laptops
- ❌ Office printers & scanners
- ❌ Office water cooler
- ❌ Presentation whiteboard
- ❌ Wall-mounted conference video screen
- ❌ Stacks of office paperwork
- ❌ Ceramic coffee mugs

### Custom 32 × 32 Pixel-Art Sprites
To bridge these gaps without breaking the art style, `tools/make-custom-sprites-32.ts` generates authentic 32x32 pixel-art PNGs using the exact dark-outline palette, saturation, and shading conventions of Kenney:
1. `monitor_32.png` — Modern widescreen monitor on aluminum stand with code glow
2. `laptop_32.png` — Open silver laptop
3. `water_cooler_32.png` — Clear water jug with red/blue spigots and drip tray
4. `whiteboard_32.png` — Wheeled office whiteboard with marker diagrams
5. `conference_screen_32.png` — Wall-mounted 32x32 video presentation display
6. `printer_32.png` — Office multi-function printer with paper feed tray
7. `vending_machine_32.png` — Snack & cold drink vending machine for the lounge
8. `tv_32.png` — Large flatscreen TV on media console for lounge
9. `coffee_machine_32.png` — Commercial espresso brewer with glass carafe for cafeteria
10. `exit_sign_32.png` — Illuminated green emergency exit sign
11. `game_table_32.png` — Green felt foosball table with steel rods
12. `reception_desk_32.png` — Wood and laminate reception desk
13. `paper_stack_32.png` — Paperwork stack
14. `coffee_mug_32.png` — Ceramic mug with coffee

Combined tileset: `client/public/assets/custom/custom_tileset_32.png` (512 × 32 px, 16 columns).

---

## 3. Universal LPC Spritesheet Character Layers (`client/public/assets/lpc/`)
- Source: [Liberated Pixel Cup Universal Character Generator](https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator)
- Frame size: 64 × 64 pixels (walk animation: 4 directions, 9 frames per row, row 2 frame 0 as front idle).
- Strictly filtered for permissive **CC0, CC-BY, and OGA-BY** licenses only (GPL and CC-BY-SA excluded).
- Full attribution provided in CREDITS screen and `CREDITS_LPC.md`.

| File | Size | Description & Usage |
|------|------|---------------------|
| `monitor.png` | 16×16 | Modern LCD computer monitor with screen glow & desk stand on developer desks. |
| `laptop.png` | 16×16 | Open silver laptop with keyboard & glowing display for desks & conference table. |
| `water_cooler.png` | 16×16 | Classic office water cooler with inverted blue water jug and dual taps. |
| `whiteboard.png` | 16×16 | Aluminum-framed collaboration whiteboard with charts and notes on a stand. |
| `conference_screen.png` | 16×16 | Large presentation monitor mounted on the conference room front wall. |
| `printer.png` | 16×16 | Multi-function laser printer with paper output tray for open office corner. |
| `paper_stack.png` | 16×16 | Stack of documents and paperwork on work desks. |
| `coffee_mug.png` | 16×16 | Ceramic coffee mug placed on desks and pantry counter. |

---

## 3. Manifest Centralization
Every asset key, sheet path, frame index, and custom sprite path is defined in [`client/src/game/assets.ts`](file:///Users/draksharapusaicharan/Desktop/projects/groupconnect/client/src/game/assets.ts). Game scenes and React UI reference solely this manifest, enabling drop-in upgrades (e.g. LimeZu 32x32) without modifying gameplay logic.
