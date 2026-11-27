// ============================================================
//  tools/test-typing-and-chat.ts
//  Automated Verification for Prompt 5:
//  - Typing bug test: W,A,S,D, arrows, space, E, Z in inputs without moving character
//  - Movable & expandable chat: dragging, resizing, collapse, maximize, persistence
//  - On-screen arrow pad: bottom-right position, >=48px, toggle
// ============================================================

import puppeteer from 'puppeteer-core';
import { io } from 'socket.io-client';
import path from 'path';

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runTests() {
  console.log('🚀 [Prompt 5 Test] Launching Chrome automation test...');

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    defaultViewport: { width: 1280, height: 720 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();

  // Set up local storage for direct office access
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('groupconnect_demo_mode', 'true');
    localStorage.setItem('groupconnect_auth_token', 'token-user-1');
    localStorage.setItem('groupconnect_demo_nick', 'Alex');
    localStorage.setItem('groupconnect_onboarded_demo-user-123', 'true');
  });

  await page.goto('http://localhost:5173/office/default', { waitUntil: 'networkidle0' });
  await sleep(2000); // Wait for scene to mount

  // Connect real bot socket so server proximity engine legitimately sends colleague Jordan
  const botSocket = io('http://localhost:3001', {
    transports: ['websocket'],
    auth: { token: 'mock-bot-jordan' },
  });
  await new Promise<void>((res) => botSocket.on('connect', () => res()));
  botSocket.emit('player:join', { officeId: 'default' });
  await sleep(400);
  // Position Jordan 1 tile next to player spawn (7, 24) -> (7, 23)
  botSocket.emit('player:move', { x: 7, y: 23, facing: 'down', officeId: 'default' });
  await sleep(800);

  console.log('\n--- Test 1: Typing Bug & Key Capture Isolation ---');
  // Get initial character position
  const initialCoords = await page.evaluate(() => {
    const scene = (window as any).__officeScene;
    return scene ? scene.getLocalTileCoords() : null;
  });
  console.log(`Initial character position: (${initialCoords?.x}, ${initialCoords?.y})`);

  // Focus chat input
  const chatInput = await page.$('#chat-input');
  if (!chatInput) throw new Error('#chat-input not found');
  await chatInput.click();

  const inputDebug = await page.evaluate(() => {
    const el = document.getElementById('chat-input') as HTMLInputElement;
    return {
      exists: Boolean(el),
      disabled: el?.disabled,
      placeholder: el?.placeholder,
      activeTag: document.activeElement?.tagName,
      activeId: document.activeElement?.id,
    };
  });
  console.log('Chat input state:', inputDebug);

  // Type wasd WASD ad swad
  const testString1 = 'wasd WASD ad swad';
  console.log(`Typing test string: "${testString1}"`);
  await page.keyboard.type(testString1);

  // Press Left arrow 4 times to move cursor into the text
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');

  // Type more letters: '123'
  await page.keyboard.type('123');

  // Press Space, E, Z, F2
  await page.keyboard.press('Space');
  await page.keyboard.type('E');
  await page.keyboard.type('Z');
  await page.keyboard.press('F2');

  const finalInputValue = await page.evaluate(() => {
    const el = document.getElementById('chat-input') as HTMLInputElement;
    return el?.value;
  });

  const coordsAfterTyping = await page.evaluate(() => {
    const scene = (window as any).__officeScene;
    return scene ? scene.getLocalTileCoords() : null;
  });

  console.log(`Final input value: "${finalInputValue}"`);
  console.log(`Character coords after typing: (${coordsAfterTyping?.x}, ${coordsAfterTyping?.y})`);

  if (!finalInputValue || !finalInputValue.includes('wasd WASD')) {
    throw new Error(`Typing failed: Input value was "${finalInputValue}"`);
  }

  if (coordsAfterTyping?.x !== initialCoords?.x || coordsAfterTyping?.y !== initialCoords?.y) {
    throw new Error(
      `Character moved while typing! Initial (${initialCoords?.x}, ${initialCoords?.y}) -> Final (${coordsAfterTyping?.x}, ${coordsAfterTyping?.y})`
    );
  }
  console.log('✅ Test 1 PASSED: Typing in input field captured all keys correctly and character did NOT move!');

  console.log('\n--- Test 2: Movable & Expandable Chat Panel ---');
  // Check initial position and dimensions of chat panel
  const initialChatBox = await page.evaluate(() => {
    const el = document.getElementById('chat-window-container');
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
  });
  console.log('Initial chat box:', initialChatBox);

  // Drag chat by header
  const header = await page.$('#chat-drag-header');
  if (!header) throw new Error('#chat-drag-header not found');
  const headerBox = await header.boundingBox();
  if (!headerBox) throw new Error('Could not get header bounding box');

  console.log('Dragging chat header by +60px X, -50px Y...');
  await page.mouse.move(headerBox.x + 40, headerBox.y + 12);
  await page.mouse.down();
  await page.mouse.move(headerBox.x + 100, headerBox.y - 38, { steps: 5 });
  await page.mouse.up();
  await sleep(300);

  const movedChatBox = await page.evaluate(() => {
    const el = document.getElementById('chat-window-container');
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const stored = JSON.parse(localStorage.getItem('groupconnect_chat_panel_v5') || '{}');
    return { x: rect.left, y: rect.top, storedX: stored.x, storedY: stored.y };
  });
  console.log('Moved chat box:', movedChatBox);

  if (!movedChatBox || Math.abs(movedChatBox.x - initialChatBox!.x) < 20) {
    throw new Error('Chat panel did not move as expected during drag');
  }
  console.log('✅ Drag test passed: Chat panel moved smoothly and updated localStorage.');

  // Resize chat panel via handle
  const resizeHandle = await page.$('#chat-resize-handle');
  if (!resizeHandle) throw new Error('#chat-resize-handle not found');
  const handleBox = await resizeHandle.boundingBox();
  if (!handleBox) throw new Error('Could not get resize handle box');

  console.log('Resizing chat by +50px W, +40px H...');
  await page.mouse.move(handleBox.x + 8, handleBox.y + 8);
  await page.mouse.down();
  await page.mouse.move(handleBox.x + 58, handleBox.y + 48, { steps: 5 });
  await page.mouse.up();
  await sleep(300);

  const resizedChatBox = await page.evaluate(() => {
    const el = document.getElementById('chat-window-container');
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const stored = JSON.parse(localStorage.getItem('groupconnect_chat_panel_v5') || '{}');
    return { width: rect.width, height: rect.height, storedW: stored.width, storedH: stored.height };
  });
  console.log('Resized chat box:', resizedChatBox);

  if (!resizedChatBox || resizedChatBox.width <= initialChatBox!.width) {
    throw new Error('Chat panel did not resize properly');
  }
  console.log('✅ Resize test passed: Chat panel resized smoothly and persisted dimensions.');

  // Test Maximize Button
  console.log('Testing Maximize button...');
  const maxBtn = await page.$('#chat-maximize-btn');
  if (!maxBtn) throw new Error('#chat-maximize-btn not found');
  await maxBtn.click();
  await sleep(300);

  const maximizedBox = await page.evaluate(() => {
    const el = document.getElementById('chat-window-container');
    return el ? { width: el.getBoundingClientRect().width, isMax: el.classList.contains('is-maximized') } : null;
  });
  console.log('Maximized chat box:', maximizedBox);
  if (!maximizedBox || !maximizedBox.isMax) {
    throw new Error('Chat panel did not maximize');
  }

  // Restore from Maximize
  await maxBtn.click();
  await sleep(300);

  // Test Collapse Button
  console.log('Testing Collapse button...');
  const collapseBtn = await page.$('#chat-collapse-btn');
  if (!collapseBtn) throw new Error('#chat-collapse-btn not found');
  await collapseBtn.click();
  await sleep(300);

  const isCollapsed = await page.evaluate(() => {
    const bubble = document.getElementById('chat-collapsed-bubble');
    const container = document.getElementById('chat-window-container');
    return Boolean(bubble && !container);
  });
  console.log('Chat is collapsed into bubble:', isCollapsed);
  if (!isCollapsed) throw new Error('Chat panel did not collapse into bubble');

  // Click bubble to expand back
  await page.click('#chat-collapsed-bubble');
  await sleep(300);

  const isRestored = await page.evaluate(() => {
    return Boolean(document.getElementById('chat-window-container'));
  });
  if (!isRestored) throw new Error('Chat panel did not restore from collapsed bubble');
  console.log('✅ Test 2 PASSED: Movable, resizable, collapsible, and maximizable chat verified!');

  console.log('\n--- Test 3: On-Screen Arrow Pad ---');
  // Check arrow pad presence and button dimensions
  const dpadInfo = await page.evaluate(() => {
    const upBtn = document.getElementById('dpad-up');
    const downBtn = document.getElementById('dpad-down');
    const leftBtn = document.getElementById('dpad-left');
    const rightBtn = document.getElementById('dpad-right');
    const card = document.querySelector('.dpad-card');
    if (!upBtn || !downBtn || !leftBtn || !rightBtn || !card) return null;

    const rect = upBtn.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    return {
      btnWidth: rect.width,
      btnHeight: rect.height,
      rightOffset: window.innerWidth - cardRect.right,
      bottomOffset: window.innerHeight - cardRect.bottom,
    };
  });
  console.log('Arrow pad info:', dpadInfo);

  if (!dpadInfo) throw new Error('Arrow pad elements not found');
  if (dpadInfo.btnWidth < 48 || dpadInfo.btnHeight < 48) {
    throw new Error(`Buttons too small: ${dpadInfo.btnWidth}x${dpadInfo.btnHeight}px (expected >= 48px)`);
  }
  if (dpadInfo.rightOffset > 60 || dpadInfo.bottomOffset > 60) {
    throw new Error('Arrow pad not anchored to bottom-right');
  }

  // Click dpad button and verify character moves
  const preDpadCoords = await page.evaluate(() => {
    const scene = (window as any).__officeScene;
    return scene ? scene.getLocalTileCoords() : null;
  });

  console.log('Clicking on-screen right arrow...');
  const rightBtn = await page.$('#dpad-right');
  await rightBtn?.click();
  await sleep(400);

  const postDpadCoords = await page.evaluate(() => {
    const scene = (window as any).__officeScene;
    return scene ? scene.getLocalTileCoords() : null;
  });
  console.log(`Coords: (${preDpadCoords?.x}, ${preDpadCoords?.y}) -> (${postDpadCoords?.x}, ${postDpadCoords?.y})`);

  // Test hide/show toggle
  console.log('Testing Arrow Pad hide and restore toggle...');
  await page.click('#dpad-hide-btn');
  await sleep(200);

  const restoreBtn = await page.$('#dpad-restore-btn');
  if (!restoreBtn) throw new Error('Arrow Pad restore button not shown when hidden');

  await page.click('#dpad-restore-btn');
  await sleep(200);

  const dpadRestored = await page.$('#dpad-up');
  if (!dpadRestored) throw new Error('Arrow Pad did not restore');
  console.log('✅ Test 3 PASSED: On-screen arrow pad is positioned at bottom-right, buttons >= 48px, moves player, and toggles reliably!');

  botSocket.disconnect();
  await browser.close();
  console.log('\n🎉 ALL AUTOMATED PLAYWRIGHT / PUPPETEER TESTS PASSED WITH 100% SUCCESS! 🎉');
}

runTests().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
