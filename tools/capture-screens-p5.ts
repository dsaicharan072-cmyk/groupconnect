// ============================================================
//  tools/capture-screens-p5.ts
//  Visual QA Automation for Prompt 5:
//  Captures:
//  1. auth_glass_theme.png (Translucent white glass auth card)
//  2. auth_error_details.png (Real error with status/code details line)
//  3. lobby_formal.png (Lobby hub with formal attire character & doors)
//  4. wardrobe_formal_outfits.png (Wardrobe modal with formal outfits only)
//  5. office_outdoor_scenery.png (Office with parking lot, cars, park, fountain, canal bridge)
//  6. chat_moved_resized.png (Movable & resizable floating white glass chat)
//  7. arrow_pad_bottom_right.png (Translucent white glass on-screen arrow pad)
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
  console.log('🚀 [QA P5] Launching Chrome automation for Prompt 5 screens...');

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    defaultViewport: { width: 1366, height: 768 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();

  // -------------------------------------------------------------
  // Screen 1: Auth Glass Theme
  // -------------------------------------------------------------
  console.log('[QA P5] Capturing 1: auth_glass_theme.png...');
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' });
  await page.evaluate(() => {
    localStorage.clear();
  });
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' });
  await sleep(1000);
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'auth_glass_theme.png') });
  console.log('📸 Saved auth_glass_theme.png');

  // -------------------------------------------------------------
  // Screen 2: Auth Error with Details Line
  // -------------------------------------------------------------
  console.log('[QA P5] Capturing 2: auth_error_details.png...');
  await page.type('#signin-email', 'tester.prompt5@example.com');
  await page.type('#signin-password', 'wrongpassword123');
  await page.click('#auth-submit-btn');
  // Wait for real error response from Supabase
  await sleep(2500);
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'auth_error_details.png') });
  console.log('📸 Saved auth_error_details.png');

  // -------------------------------------------------------------
  // Screen 3: Lobby with Formal Attire Character & Doors
  // -------------------------------------------------------------
  console.log('[QA P5] Capturing 3: lobby_formal.png...');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('groupconnect_demo_mode', 'true');
    localStorage.setItem('groupconnect_auth_token', 'token-user-1');
    localStorage.setItem('groupconnect_demo_nick', 'Alex');
    localStorage.setItem('groupconnect_onboarded_demo-user-123', 'true');
  });
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' });
  await sleep(2000);
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'lobby_formal.png') });
  console.log('📸 Saved lobby_formal.png');

  // -------------------------------------------------------------
  // Screen 4: Wardrobe Modal with Formal Outfits Only
  // -------------------------------------------------------------
  console.log('[QA P5] Capturing 4: wardrobe_formal_outfits.png...');
  await page.click('#dressing-room-btn');
  await sleep(800);
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'wardrobe_formal_outfits.png') });
  console.log('📸 Saved wardrobe_formal_outfits.png');

  // Close wardrobe
  const closeBtn = await page.$('.wardrobe-close-btn');
  if (closeBtn) await closeBtn.click();
  await sleep(400);

  // -------------------------------------------------------------
  // Screen 5: Office Outdoor Scenery (Parking lot, cars, park, fountain, canal bridge)
  // -------------------------------------------------------------
  console.log('[QA P5] Capturing 5: office_outdoor_scenery.png...');
  await page.goto('http://localhost:5173/office/default', { waitUntil: 'networkidle0' });
  await sleep(2500);

  // Zoom out slightly to capture the outdoor surroundings beautifully
  await page.click('#zoom-out-btn');
  await sleep(500);
  // Pan camera south to show parking lot and cars clearly
  await page.evaluate(() => {
    const scene = (window as any).__officeScene;
    if (scene) {
      scene.teleportTo(8, 25, 'down');
    }
  });
  await sleep(800);
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'office_outdoor_scenery.png') });
  console.log('📸 Saved office_outdoor_scenery.png');

  // -------------------------------------------------------------
  // Screen 6: Movable & Resized Chat Window
  // -------------------------------------------------------------
  console.log('[QA P5] Capturing 6: chat_moved_resized.png...');
  // Move player back inside office
  await page.evaluate(() => {
    const scene = (window as any).__officeScene;
    if (scene) {
      scene.teleportTo(8, 20, 'down');
    }
  });
  await sleep(500);

  // Drag chat header to a floating position
  const header = await page.$('#chat-drag-header');
  if (header) {
    const headerBox = await header.boundingBox();
    if (headerBox) {
      await page.mouse.move(headerBox.x + 30, headerBox.y + 12);
      await page.mouse.down();
      await page.mouse.move(headerBox.x + 120, headerBox.y - 60, { steps: 5 });
      await page.mouse.up();
      await sleep(300);
    }
  }

  // Resize chat window via handle
  const resizeHandle = await page.$('#chat-resize-handle');
  if (resizeHandle) {
    const rBox = await resizeHandle.boundingBox();
    if (rBox) {
      await page.mouse.move(rBox.x + 8, rBox.y + 8);
      await page.mouse.down();
      await page.mouse.move(rBox.x + 60, rBox.y + 50, { steps: 5 });
      await page.mouse.up();
      await sleep(300);
    }
  }

  await page.screenshot({ path: path.join(DOCS_SCREENS, 'chat_moved_resized.png') });
  console.log('📸 Saved chat_moved_resized.png');

  // -------------------------------------------------------------
  // Screen 7: On-Screen Arrow Pad at Bottom-Right
  // -------------------------------------------------------------
  console.log('[QA P5] Capturing 7: arrow_pad_bottom_right.png...');
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'arrow_pad_bottom_right.png') });
  console.log('📸 Saved arrow_pad_bottom_right.png');

  await browser.close();
  console.log('🎉 [QA P5] All 7 Prompt 5 screenshots captured successfully!');
}

main().catch((err) => {
  console.error('❌ QA screen capture failed:', err);
  process.exit(1);
});
