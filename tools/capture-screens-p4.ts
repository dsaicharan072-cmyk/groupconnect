// ============================================================
//  tools/capture-screens-p4.ts
//  Visual QA Automation for Prompt 4:
//  Captures:
//  1. chat_popup.png (toast popup & in-world speech bubble)
//  2. chat_history.png (scrollable history panel & mute action)
//  3. incoming_call_popup.png (incoming video call modal with Accept/Decline)
//  4. conference_call_two_video_tiles.png (conference call with two video tiles & speaking ring)
//  5. f2_diagnostics_panel.png (F2 diagnostics modal)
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
  console.log('🚀 [QA P4] Launching Chrome automation for Prompt 4 screens...');

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    defaultViewport: { width: 1366, height: 768 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();

  // Navigate to office in demo mode
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('groupconnect_demo_mode', 'true');
    localStorage.setItem('groupconnect_auth_token', 'token-user-1');
    localStorage.setItem('groupconnect_demo_nick', 'Alex');
    localStorage.setItem('groupconnect_onboarded_demo-user-123', 'true');
  });

  await page.goto('http://localhost:5173/office/default', { waitUntil: 'networkidle0' });
  await sleep(2500); // Wait for scene to mount and connect

  console.log('[QA P4] Office loaded. Adding simulated nearby colleague Bob...');
  await page.evaluate(() => {
    const scene = (window as any).__officeScene;
    if (scene) {
      scene.addTestPlayer({
        id: 'sock-bob',
        userId: 'user-bob',
        nickname: 'Bob',
        x: 8,
        y: 24, // 1 tile next to local player spawn (7, 24)
        facing: 'left',
        appearance: {
          body: 'male',
          skin: 'tan',
          hair: 'short',
          hairColor: 'black',
          outfit: 'outfit_red_polo_khakis',
        },
        officeId: 'default',
      });
    }
  });
  await sleep(1000);

  // -------------------------------------------------------------
  // SCREEN 1: chat_popup.png (Toast popup + in-world speech bubble)
  // -------------------------------------------------------------
  console.log('[QA P4] Triggering chat message from Bob...');
  await page.evaluate(() => {
    const msg1 = {
      id: 'msg-1',
      from: { id: 'sock-bob', nickname: 'Bob' },
      text: 'Hey Alex! Do you have a minute to chat about the Q3 release?',
      ts: Date.now() - 30000,
      private: false,
    };
    const msg2 = {
      id: 'msg-2',
      from: { id: 'sock-me', nickname: 'Alex' },
      text: 'Sure Bob, let me check the numbers!',
      ts: Date.now() - 10000,
      private: false,
    };
    const msg3 = {
      id: 'msg-3',
      from: { id: 'sock-bob', nickname: 'Bob' },
      text: 'Great, let us meet in the Conference Room call.',
      ts: Date.now(),
      private: false,
    };

    // Add to chat history
    (window as any).__officePage?.addChatMessage(msg1);
    (window as any).__officePage?.addChatMessage(msg2);
    (window as any).__officePage?.addChatMessage(msg3);

    // Trigger toast in React UI
    (window as any).__officePage?.triggerToast(msg3);

    // Trigger floating speech bubble in world above Bob's head
    (window as any).__officeScene?.showSpeechBubble(
      'sock-bob',
      'Great, let us meet in the Conference Room call.',
      10000
    );
  });

  // Type something into chat input
  await page.evaluate(() => {
    const input = document.getElementById('chat-input') as HTMLInputElement | null;
    if (input) {
      input.value = 'Joining the conference call now!';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  await sleep(600);

  console.log('[QA P4] Capturing chat_popup.png...');
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'chat_popup.png') });
  console.log('✅ Captured chat_popup.png');

  // -------------------------------------------------------------
  // SCREEN 2: chat_history.png (Scrollable history drawer)
  // -------------------------------------------------------------
  console.log('[QA P4] Opening Chat History drawer...');
  await page.evaluate(() => {
    // Click History button
    const historyBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('History')
    );
    historyBtn?.click();
  });
  await sleep(800);

  console.log('[QA P4] Capturing chat_history.png...');
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'chat_history.png') });
  console.log('✅ Captured chat_history.png');

  // Close history drawer
  await page.evaluate(() => {
    const historyBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('History')
    );
    historyBtn?.click();
  });
  await sleep(400);

  // -------------------------------------------------------------
  // SCREEN 3: incoming_call_popup.png (1-to-1 video call invite)
  // -------------------------------------------------------------
  console.log('[QA P4] Triggering incoming call modal from Bob...');
  await page.evaluate(() => {
    (window as any).__officePage?.triggerIncomingCall({
      callId: 'call-sample-12345',
      from: { id: 'sock-bob', nickname: 'Bob (Lead Dev)' },
    });
  });
  await sleep(800);

  console.log('[QA P4] Capturing incoming_call_popup.png...');
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'incoming_call_popup.png') });
  console.log('✅ Captured incoming_call_popup.png');

  // Dismiss incoming call
  await page.evaluate(() => {
    const declineBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Decline')
    );
    declineBtn?.click();
  });
  await sleep(400);

  // -------------------------------------------------------------
  // SCREEN 4: conference_call_two_video_tiles.png (Conference call with 2 video tiles)
  // -------------------------------------------------------------
  console.log('[QA P4] Teleporting into Conference Room and simulating 2-participant video call...');
  await page.evaluate(() => {
    const scene = (window as any).__officeScene;
    if (scene) {
      scene.teleportTo(27, 3, 'down'); // Inside conference room table
      scene.setPlayerSpeaking('local', true); // Speaking halo on local player
    }

    (window as any).__officePage?.triggerConnectedCall({
      callId: 'conf-call-999',
      roomName: 'zone-default-conference',
      token: 'mock-token',
      livekitUrl: 'wss://mock.livekit.cloud',
    });

    // Populate mock video participants in top-right panel
    (window as any).livekitService?.setMockParticipants([
      {
        identity: 'user-alex',
        name: 'Alex',
        isLocal: true,
        isSpeaking: true,
        isMuted: false,
      },
      {
        identity: 'user-bob',
        name: 'Bob (Lead Dev)',
        isLocal: false,
        isSpeaking: false,
        isMuted: true,
      },
    ]);
  });
  await sleep(1200);

  console.log('[QA P4] Capturing conference_call_two_video_tiles.png...');
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'conference_call_two_video_tiles.png') });
  console.log('✅ Captured conference_call_two_video_tiles.png');

  // -------------------------------------------------------------
  // SCREEN 5: f2_diagnostics_panel.png (Diagnostics modal toggled with F2)
  // -------------------------------------------------------------
  console.log('[QA P4] Toggling F2 diagnostics modal...');
  await page.keyboard.press('F2');
  await sleep(800);

  console.log('[QA P4] Capturing f2_diagnostics_panel.png...');
  await page.screenshot({ path: path.join(DOCS_SCREENS, 'f2_diagnostics_panel.png') });
  console.log('✅ Captured f2_diagnostics_panel.png');

  await browser.close();
  console.log('🎉 [QA P4] All 5 required Prompt 4 screenshots captured successfully!');
}

main().catch((err) => {
  console.error('❌ [QA P4] Screenshot automation failed:', err);
  process.exit(1);
});
