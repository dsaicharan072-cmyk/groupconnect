// ============================================================
//  tools/capture-screens-p3.ts
//  Visual QA Automation: Captures all required screenshots for Prompt 3/5
//  1. Office at default zoom (1366x768 and 1920x1080) with minimap
//  2. Corners (NW, NE, SW, SE) and top wall visibility
//  3. Cabin, Conference room, Pantry, Lounge furniture
//  4. Sharp nicknames at zoom 1 and zoom 2 (smooth HTML overlay)
//  5. One-time Character Creation & Wardrobe Before/After
//  6. Two players in proximity
// ============================================================

import puppeteer from 'puppeteer-core';
import path from 'path';
import fs from 'fs';

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DOCS_SCREENS = path.resolve('docs/screens');

if (!fs.existsSync(DOCS_SCREENS)) {
  fs.mkdirSync(DOCS_SCREENS, { recursive: true });
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  console.log('[QA] Starting visual capture automation with Chrome...');

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    defaultViewport: { width: 1366, height: 768 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();

  // -------------------------------------------------------------
  // STEP A: Sign In & Character Creation Modal
  // -------------------------------------------------------------
  console.log('[QA] 1. Preparing Character Creation flow...');
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('groupconnect_demo_mode', 'true');
    localStorage.setItem('groupconnect_auth_token', 'token-user-1');
    localStorage.setItem('groupconnect_demo_nick', 'Alex');
    // Removing onboarding key triggers CharacterCreationModal
    localStorage.removeItem('gc_created_demo-user-123');
  });

  await page.reload({ waitUntil: 'networkidle0' });
  await sleep(1500);

  console.log('[QA] Capturing 5_character_creation.png...');
  await page.waitForSelector('.char-create-card', { timeout: 10000 });
  await sleep(1500); // allow preview canvas sprite to draw
  await page.screenshot({ path: path.join(DOCS_SCREENS, '5_character_creation.png') });
  console.log('✅ Captured 5_character_creation.png');

  // Click "Create Character & Enter Lobby"
  const submitBtn = await page.$('#create-character-btn');
  if (submitBtn) {
    await submitBtn.click();
    await sleep(2500); // allow Lobby scene to mount
  }

  // -------------------------------------------------------------
  // STEP B: Wardrobe (Changing Room in Lobby) Before & After
  // -------------------------------------------------------------
  console.log('[QA] 2. Moving to Changing Room in Lobby...');
  await page.evaluate(() => {
    const scene = (window as any).__lobbyScene;
    if (scene) {
      scene.moveToTile(31, 3, 'down'); // standing directly at mirror facing front
      scene.openWardrobeView();
    }
  });
  await sleep(1000);

  // Trigger Wardrobe modal
  await page.evaluate(() => {
    const scene = (window as any).__lobbyScene;
    if (scene) {
      scene.triggerActiveInteraction();
    }
  });
  await sleep(1000);

  await page.waitForSelector('.wardrobe-drawer-container', { timeout: 8000 });
  console.log('[QA] Capturing 5_wardrobe_before.png...');
  await page.screenshot({ path: path.join(DOCS_SCREENS, '5_wardrobe_before.png') });
  console.log('✅ Captured 5_wardrobe_before.png');

  // Select a different outfit card (2nd outfit option)
  const outfitCards = await page.$$('.wardrobe-item-card');
  if (outfitCards.length >= 2) {
    await outfitCards[1].click();
    await sleep(1500); // allow canvas compositor to render new dress on character at mirror
    console.log('[QA] Capturing 5_wardrobe_after.png...');
    await page.screenshot({ path: path.join(DOCS_SCREENS, '5_wardrobe_after.png') });
    console.log('✅ Captured 5_wardrobe_after.png');

    // Click Save Outfit button
    const saveBtn = await page.$('#wardrobe-save-btn');
    if (saveBtn) {
      await saveBtn.click();
      await sleep(1000);
    }
  }

  // -------------------------------------------------------------
  // STEP C: Enter 44x28 Office
  // -------------------------------------------------------------
  console.log('[QA] 3. Entering 44x28 Office...');
  await page.goto('http://localhost:5173/office/qa-test-office', { waitUntil: 'networkidle0' });
  await sleep(3500); // allow map and LPC composite textures to initialize

  // Ensure default zoom 1 and local player centered in workspace
  await page.evaluate(() => {
    const scene = (window as any).__officeScene;
    if (scene) {
      scene.setZoom(1);
      scene.teleportTo(22, 14, 'down');
    }
  });
  await sleep(1500);

  // 1. Office at Default Zoom (1366x768 and 1920x1080) with Minimap
  console.log('[QA] Capturing 1_office_default_zoom_1366.png...');
  await page.setViewport({ width: 1366, height: 768 });
  await sleep(800);
  await page.screenshot({ path: path.join(DOCS_SCREENS, '1_office_default_zoom_1366.png') });
  console.log('✅ Captured 1_office_default_zoom_1366.png');

  console.log('[QA] Capturing 1_office_default_zoom_1920.png...');
  await page.setViewport({ width: 1920, height: 1080 });
  await sleep(800);
  await page.screenshot({ path: path.join(DOCS_SCREENS, '1_office_default_zoom_1920.png') });
  console.log('✅ Captured 1_office_default_zoom_1920.png');

  // Back to 1366x768
  await page.setViewport({ width: 1366, height: 768 });
  await sleep(600);

  // -------------------------------------------------------------
  // STEP D: Corner and Wall Visibility Checks (4-tile margin)
  // -------------------------------------------------------------
  console.log('[QA] 4. Capturing Corner & Top Wall Visibility...');

  // Corner NW (Cabin 1 interior corner: x 1, y 1)
  await page.evaluate(() => {
    (window as any).__officeScene?.teleportTo(1, 1, 'down');
  });
  await sleep(800);
  await page.screenshot({ path: path.join(DOCS_SCREENS, '2_corner_nw.png') });
  console.log('✅ Captured 2_corner_nw.png');

  // Corner NE (Meeting Room top-right interior corner: x 42, y 1)
  await page.evaluate(() => {
    (window as any).__officeScene?.teleportTo(42, 1, 'down');
  });
  await sleep(800);
  await page.screenshot({ path: path.join(DOCS_SCREENS, '2_corner_ne.png') });
  console.log('✅ Captured 2_corner_ne.png');

  // Corner SW (Reception bottom-left corner: x 1, y 26)
  await page.evaluate(() => {
    (window as any).__officeScene?.teleportTo(1, 26, 'up');
  });
  await sleep(800);
  await page.screenshot({ path: path.join(DOCS_SCREENS, '2_corner_sw.png') });
  console.log('✅ Captured 2_corner_sw.png');

  // Corner SE (Lounge bottom-right corner: x 42, y 26)
  await page.evaluate(() => {
    (window as any).__officeScene?.teleportTo(42, 26, 'up');
  });
  await sleep(800);
  await page.screenshot({ path: path.join(DOCS_SCREENS, '2_corner_se.png') });
  console.log('✅ Captured 2_corner_se.png');

  // Top Wall (Cabin 3 standing directly in front of top wall: x 15, y 1)
  await page.evaluate(() => {
    (window as any).__officeScene?.teleportTo(15, 1, 'down');
  });
  await sleep(800);
  await page.screenshot({ path: path.join(DOCS_SCREENS, '2_top_wall.png') });
  console.log('✅ Captured 2_top_wall.png');

  // -------------------------------------------------------------
  // STEP E: Room Structure & Furniture Close-ups
  // -------------------------------------------------------------
  console.log('[QA] 5. Capturing Room & Furniture Details...');

  // Cabin 2 Furniture (x 9, y 4)
  await page.evaluate(() => {
    const scene = (window as any).__officeScene;
    if (scene) {
      scene.teleportTo(9, 4, 'down');
      scene.setZoom(1.5);
    }
  });
  await sleep(800);
  await page.screenshot({ path: path.join(DOCS_SCREENS, '3_cabin_furniture.png') });
  console.log('✅ Captured 3_cabin_furniture.png');

  // Conference Room (x 29, y 4)
  await page.evaluate(() => {
    const scene = (window as any).__officeScene;
    if (scene) {
      scene.teleportTo(29, 4, 'down');
      scene.setZoom(1.5);
    }
  });
  await sleep(800);
  await page.screenshot({ path: path.join(DOCS_SCREENS, '3_conference_room.png') });
  console.log('✅ Captured 3_conference_room.png');

  // Pantry / Cafeteria (x 21, y 24)
  await page.evaluate(() => {
    const scene = (window as any).__officeScene;
    if (scene) {
      scene.teleportTo(21, 24, 'down');
      scene.setZoom(1.5);
    }
  });
  await sleep(800);
  await page.screenshot({ path: path.join(DOCS_SCREENS, '3_pantry_cafeteria.png') });
  console.log('✅ Captured 3_pantry_cafeteria.png');

  // Lounge (x 35, y 23)
  await page.evaluate(() => {
    const scene = (window as any).__officeScene;
    if (scene) {
      scene.teleportTo(35, 23, 'down');
      scene.setZoom(1.5);
    }
  });
  await sleep(800);
  await page.screenshot({ path: path.join(DOCS_SCREENS, '3_lounge.png') });
  console.log('✅ Captured 3_lounge.png');

  // -------------------------------------------------------------
  // STEP F: Sharp HTML Nicknames at Zoom 1 and Zoom 2
  // -------------------------------------------------------------
  console.log('[QA] 6. Capturing Sharp Nicknames at Zoom 1 & 2...');

  // Zoom 1
  await page.evaluate(() => {
    const scene = (window as any).__officeScene;
    if (scene) {
      scene.teleportTo(22, 14, 'down');
      scene.setZoom(1);
    }
  });
  await sleep(800);
  await page.screenshot({ path: path.join(DOCS_SCREENS, '4_nickname_zoom1.png') });
  console.log('✅ Captured 4_nickname_zoom1.png');

  // Zoom 2
  await page.evaluate(() => {
    const scene = (window as any).__officeScene;
    if (scene) {
      scene.setZoom(2);
    }
  });
  await sleep(800);
  await page.screenshot({ path: path.join(DOCS_SCREENS, '4_nickname_zoom2.png') });
  console.log('✅ Captured 4_nickname_zoom2.png');

  // -------------------------------------------------------------
  // STEP G: Two Players in Proximity
  // -------------------------------------------------------------
  console.log('[QA] 7. Capturing Two Players in Proximity...');
  await page.evaluate(async () => {
    const scene = (window as any).__officeScene;
    if (scene) {
      scene.teleportTo(20, 14, 'right');
      scene.setZoom(1.5);
      scene.addTestPlayer({
        id: 'peer-sam-colleague',
        nickname: 'Samantha (Design)',
        appearance: {
          body: 'female',
          skin: 'peach',
          hair: 'bob',
          hairColor: 'black',
          outfit: 'outfit_lavender_blouse_skirt',
        },
        x: 21,
        y: 14,
        facing: 'left',
      });
    }
  });
  await sleep(1500); // allow LPC texture compositing for Samantha
  await page.screenshot({ path: path.join(DOCS_SCREENS, '6_two_players_proximity.png') });
  console.log('✅ Captured 6_two_players_proximity.png');

  console.log('[QA] All requested screenshots captured successfully in docs/screens/!');
  await browser.close();
}

main().catch((err) => {
  console.error('[QA] Error capturing screenshots:', err);
  process.exit(1);
});
