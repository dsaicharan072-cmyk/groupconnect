// ============================================================
//  tools/capture-screens-2b.ts
//  Automated visual QA screenshot capture for Prompt 2B
//  Captures:
//   1. docs/screens/sign_in.png
//   2. docs/screens/lobby_doors.png (shows at least 3 office doors with nameplates & "Press E" prompt)
//   3. docs/screens/changing_room.png (shows dressing room customizer modal)
//   4. docs/screens/office.png (shows multiplayer office with exit door & HUD leave button)
// ============================================================

import puppeteer from 'puppeteer-core';
import path from 'path';
import fs from 'fs';

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DOCS_SCREENS = path.resolve('docs/screens');

if (!fs.existsSync(DOCS_SCREENS)) {
  fs.mkdirSync(DOCS_SCREENS, { recursive: true });
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function capture() {
  console.log('[QA 2B] Launching Chrome via puppeteer-core...');

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    defaultViewport: { width: 1280, height: 800 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();

  // Clear local storage for clean sign-in view
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' });
  await page.evaluate(() => {
    localStorage.clear();
  });
  await page.reload({ waitUntil: 'networkidle0' });
  await sleep(1000);

  // 1. Sign In / Sign Up Screen
  console.log('[QA 2B] Capturing sign_in.png...');
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'sign_in.png') });

  // 2. Click Dev / Demo Mode to log in and enter Lobby
  console.log('[QA 2B] Entering Lobby...');
  await page.click('#demo-login-btn');
  await sleep(2500); // Allow Phaser Lobby map and door slots to load

  // Move character right in front of office doors row 0 at (10, 7)
  // This frames Engineering Pod (5, 6), Product Design Studio (10, 6), and Town Hall (15, 6)
  await page.evaluate(() => {
    const scene = (window as any).__lobbyScene;
    if (scene) {
      scene.moveToTile(10, 7, 'right');
    }
  });
  await sleep(1200);

  // 2. Lobby with at least 3 office doors and nameplates
  console.log('[QA 2B] Capturing lobby_doors.png...');
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'lobby_doors.png') });

  // 3. Open Changing Room / Customizer Modal
  console.log('[QA 2B] Opening Changing Room customizer...');
  await page.click('#dressing-room-btn');
  await sleep(1000); // Wait for modal animation & sprite render

  console.log('[QA 2B] Capturing changing_room.png...');
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'changing_room.png') });

  // Close Customizer
  const closeBtn = await page.$('.customizer-close-btn');
  if (closeBtn) {
    await closeBtn.click();
    await sleep(600);
  }

  // 4. Enter Office through the door at (10, 7) (via Press E interaction trigger)
  console.log('[QA 2B] Entering Office via door trigger...');
  await page.evaluate(() => {
    const scene = (window as any).__lobbyScene;
    if (scene) {
      scene.triggerActiveInteraction();
    }
  });
  await sleep(2500); // Wait for OfficeScene, exit door sign, and HUD to load

  console.log('[QA 2B] Capturing office.png...');
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'office.png') });

  console.log('[QA 2B] All Prompt 2B screenshots captured successfully!');
  await browser.close();
}

capture().catch((err) => {
  console.error('[QA 2B] Error during capture:', err);
  process.exit(1);
});
