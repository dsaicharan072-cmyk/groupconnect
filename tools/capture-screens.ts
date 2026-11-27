// ============================================================
//  tools/capture-screens.ts
//  Automated visual QA screenshot capture for GroupConnect
// ============================================================

import puppeteer from 'puppeteer-core';
import path from 'path';
import fs from 'fs';
import { io } from 'socket.io-client';

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DOCS_SCREENS = path.resolve('docs/screens');

if (!fs.existsSync(DOCS_SCREENS)) {
  fs.mkdirSync(DOCS_SCREENS, { recursive: true });
}

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function capture() {
  console.log('[QA] Launching Chrome via puppeteer-core...');

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    defaultViewport: { width: 1280, height: 800 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' });

  // 1. Join Screen
  console.log('[QA] Capturing join_screen.png...');
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'join_screen.png') });

  // Enter nickname and click enter
  await page.type('#nickname-input', 'Alex');
  await sleep(200);
  await page.click('#join-btn');
  await sleep(1800); // Wait for Phaser world to load

  // Helper to move player smoothly in the scene
  const navigateTo = async (tx: number, ty: number, facing: 'left' | 'right' = 'right') => {
    await page.evaluate((x, y, f) => {
      const scene = (window as any).__officeScene;
      if (scene) scene.moveToTile(x, y, f);
    }, tx, ty, facing);
    await sleep(700); // Allow camera lerp to center
  };

  // 2. Wide Office View (centered at spawn tile 10, 12)
  console.log('[QA] Capturing office_wide.png...');
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'office_wide.png') });

  // 3. Move to Conference Room (center around conference table at x: 28, y: 7)
  console.log('[QA] Navigating to Conference Room...');
  await navigateTo(28, 7, 'right');
  console.log('[QA] Capturing conference_room.png...');
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'conference_room.png') });

  // 4. Move to Lounge (center at x: 11, y: 15 on lounge rug)
  console.log('[QA] Navigating to Lounge...');
  await navigateTo(11, 15, 'left');
  await sleep(400);
  console.log('[QA] Capturing lounge.png...');
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'lounge.png') });

  // 5. Connect second player via socket right next to Alex to capture two_characters.png
  console.log('[QA] Spawning second player Taylor nearby for proximity capture...');
  const sock2 = io('http://localhost:3001', { transports: ['websocket'] });
  await new Promise<void>(resolve => sock2.once('connect', () => resolve()));

  // Alex is at (10, 15), Taylor at (11, 15) - exactly 1 tile away
  await navigateTo(10, 15, 'right');
  sock2.emit('player:join', {
    nickname: 'Taylor',
    appearance: { characterId: 'char_3', gender: 'feminine' },
    officeId: 'default',
  });
  await sleep(400);
  sock2.emit('player:move', {
    x: 11,
    y: 15,
    facing: 'left',
    officeId: 'default',
  });
  await sleep(1000);

  console.log('[QA] Capturing two_characters.png...');
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'two_characters.png') });

  sock2.disconnect();
  await browser.close();
  console.log('✅ [QA] All 5 screenshots captured successfully in docs/screens/!');
}

capture().catch(err => {
  console.error('❌ [QA] Screenshot capture failed:', err);
  process.exit(1);
});
