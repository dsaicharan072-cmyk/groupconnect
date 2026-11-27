// ============================================================
//  server/scripts/smoke.ts
//  Prompt 4: Extended 3-Bot Smoke Test for Proximity Chat & LiveKit Calls
// ============================================================

import { io, Socket } from 'socket.io-client';
import { createRealtimeServer } from '../src/index';
import { MockAuthProvider } from '../src/auth/mockAuth';
import { MockVideoProvider } from '../src/video/mockVideoProvider';
import { ChatMessage, CallIncomingPayload, CallConnectedPayload, ZoneJoinResponse, ChatAckResponse } from '../src/shared/types';

const PORT = 3099;
const SERVER_URL = process.env.SERVER_URL || `http://localhost:${PORT}`;

async function runPrompt4SmokeTest() {
  console.log('🚀 [Smoke Test] Initializing GroupConnect Prompt 4 verification server...');

  const mockAuth = new MockAuthProvider();
  const officeId = 'smoke-office-uuid';
  mockAuth.addMembership('smoke-bot-1', officeId);
  mockAuth.addMembership('smoke-bot-2', officeId);
  mockAuth.addMembership('smoke-bot-3', officeId);

  const mockVideo = new MockVideoProvider(true);
  const { httpServer } = createRealtimeServer(mockAuth, mockVideo);

  await new Promise<void>((resolve) => {
    httpServer.listen(PORT, () => {
      console.log(`[Smoke Test] Server running at ${SERVER_URL}`);
      resolve();
    });
  });

  console.log('[Smoke Test] Connecting Bot A, Bot B, and Bot C...');
  const botA: Socket = io(SERVER_URL, {
    transports: ['websocket'],
    auth: { token: 'token-bot-1' },
  });
  const botB: Socket = io(SERVER_URL, {
    transports: ['websocket'],
    auth: { token: 'token-bot-2' },
  });
  const botC: Socket = io(SERVER_URL, {
    transports: ['websocket'],
    auth: { token: 'token-bot-3' },
  });

  await Promise.all([
    new Promise<void>((res) => botA.on('connect', () => res())),
    new Promise<void>((res) => botB.on('connect', () => res())),
    new Promise<void>((res) => botC.on('connect', () => res())),
  ]);
  console.log('✅ [Smoke Test] All 3 bots connected via authenticated sockets.');

  // Join office
  botA.emit('player:join', { officeId });
  botB.emit('player:join', { officeId });
  botC.emit('player:join', { officeId });
  await new Promise((r) => setTimeout(r, 400));

  // Position bots:
  // Bot A at (10, 10)
  // Bot B at (11, 10) -> Chebyshev distance = 1 (within 2 tiles)
  // Bot C at (25, 20) -> Chebyshev distance = 15 (far away)
  botA.emit('player:move', { x: 10, y: 10, facing: 'right', officeId });
  botB.emit('player:move', { x: 11, y: 10, facing: 'left', officeId });
  botC.emit('player:move', { x: 25, y: 20, facing: 'right', officeId });
  await new Promise((r) => setTimeout(r, 600));

  console.log('📍 Bots positioned: A at (10,10), B at (11,10) [NEAR], C at (25,20) [FAR]');

  // -------------------------------------------------------------
  // Check 1: A sends "to nearby": B receives it, C does not
  // -------------------------------------------------------------
  console.log('\n--- Check 1: Proximity Chat to Nearby ---');
  let bReceivedMessage: ChatMessage | null = null;
  let cReceivedMessage: ChatMessage | null = null;

  botB.once('chat:message', (msg: ChatMessage) => {
    bReceivedMessage = msg;
  });
  botC.once('chat:message', (msg: ChatMessage) => {
    cReceivedMessage = msg;
  });

  await new Promise<void>((resolve, reject) => {
    botA.emit('chat:send', { text: 'Hello nearby friends!', to: 'nearby' }, (ack: ChatAckResponse) => {
      if (!ack.ok) return reject(new Error(`Send failed: ${ack.error}`));
      setTimeout(resolve, 300);
    });
  });

  if (!bReceivedMessage || (bReceivedMessage as ChatMessage).text !== 'Hello nearby friends!') {
    throw new Error('Bot B failed to receive nearby message');
  }
  if (cReceivedMessage !== null) {
    throw new Error('Bot C (far away) incorrectly received nearby message');
  }
  console.log('✅ Check 1 PASSED: Bot B received "to nearby", Bot C did not.');

  // -------------------------------------------------------------
  // Check 2: A sends to a list containing C: C does not receive it (not nearby)
  // -------------------------------------------------------------
  console.log('\n--- Check 2: Direct List Filter for Non-Nearby Players ---');
  cReceivedMessage = null;
  let ackDelivered = 0;

  await new Promise<void>((resolve) => {
    botA.emit('chat:send', { text: 'Direct message to C', to: [botC.id!] }, (ack: ChatAckResponse) => {
      ackDelivered = ack.delivered || 0;
      setTimeout(resolve, 300);
    });
  });

  if (cReceivedMessage !== null || ackDelivered !== 0) {
    throw new Error(`Bot C received direct message despite being outside proximity (delivered: ${ackDelivered})`);
  }
  console.log('✅ Check 2 PASSED: Direct message to distant Bot C was filtered out (delivered: 0).');

  // -------------------------------------------------------------
  // Check 3: A muted sender\'s messages are not delivered
  // -------------------------------------------------------------
  console.log('\n--- Check 3: Mute Functionality ---');
  // Bot B mutes Bot A
  botB.emit('chat:mute', { targetUserId: 'smoke-bot-1', muted: true });
  bReceivedMessage = null;

  await new Promise<void>((resolve) => {
    botA.emit('chat:send', { text: 'Are you listening?', to: 'nearby' }, () => {
      setTimeout(resolve, 300);
    });
  });

  if (bReceivedMessage !== null) {
    throw new Error('Bot B received message from muted Bot A');
  }
  console.log('✅ Check 3 PASSED: Muted sender\'s message was dropped.');

  // Unmute for subsequent tests
  botB.emit('chat:mute', { targetUserId: 'smoke-bot-1', muted: false });

  // -------------------------------------------------------------
  // Check 4: Over-long text and rate-limit bursts are rejected
  // -------------------------------------------------------------
  console.log('\n--- Check 4: Validation and Rate Limiting ---');
  const longText = 'x'.repeat(501);
  let longAckError: string | undefined;

  await new Promise<void>((resolve) => {
    botA.emit('chat:send', { text: longText, to: 'nearby' }, (ack: ChatAckResponse) => {
      if (!ack.ok) longAckError = ack.error;
      resolve();
    });
  });

  if (!longAckError || !longAckError.includes('exceeds')) {
    throw new Error(`Expected over-long text rejection, received: ${longAckError}`);
  }
  console.log('✅ Check 4a PASSED: Over-long text (501 chars) was rejected.');

  // Burst of messages to trigger rate limiter (max 5 per 5 sec)
  let rateLimitHit = false;
  for (let i = 0; i < 6; i++) {
    await new Promise<void>((resolve) => {
      botA.emit('chat:send', { text: `Burst message ${i}`, to: 'nearby' }, (ack: ChatAckResponse) => {
        if (!ack.ok && ack.error?.includes('Rate limit exceeded')) {
          rateLimitHit = true;
        }
        resolve();
      });
    });
  }

  if (!rateLimitHit) {
    throw new Error('Rate limiter failed to reject 6th rapid message burst');
  }
  console.log('✅ Check 4b PASSED: Rate limit burst correctly rejected.');

  // -------------------------------------------------------------
  // Check 5: Call invite (far rejected, near accepted with tokens)
  // -------------------------------------------------------------
  console.log('\n--- Check 5: 1-to-1 Video Calls ---');
  // Invite to far player C
  let farInviteError: string | undefined;
  await new Promise<void>((resolve) => {
    botA.emit('call:invite', { targetId: botC.id! }, (res: { ok: boolean; error?: string }) => {
      if (!res.ok) farInviteError = res.error;
      resolve();
    });
  });

  if (!farInviteError || !farInviteError.includes('too far')) {
    throw new Error(`Expected far invite rejection, got: ${farInviteError}`);
  }
  console.log('✅ Check 5a PASSED: Call invite to distant Bot C was rejected.');

  // Invite to near player B
  let incomingCallId: string | undefined;
  const incomingPromise = new Promise<void>((resolve) => {
    botB.once('call:incoming', (payload: CallIncomingPayload) => {
      incomingCallId = payload.callId;
      resolve();
    });
  });

  await new Promise<void>((resolve, reject) => {
    botA.emit('call:invite', { targetId: botB.id! }, (res: { ok: boolean; error?: string }) => {
      if (!res.ok) return reject(new Error(`Near call invite failed: ${res.error}`));
      resolve();
    });
  });

  await incomingPromise;
  if (!incomingCallId) {
    throw new Error('Bot B did not receive call:incoming');
  }
  console.log(`✅ Check 5b PASSED: Bot B received incoming call ${incomingCallId}.`);

  // Bot B accepts call
  let botAConnected: CallConnectedPayload | null = null;
  let botBConnected: CallConnectedPayload | null = null;

  botA.once('call:connected', (p: CallConnectedPayload) => {
    botAConnected = p;
  });
  botB.once('call:connected', (p: CallConnectedPayload) => {
    botBConnected = p;
  });

  await new Promise<void>((resolve, reject) => {
    botB.emit('call:accept', { callId: incomingCallId }, (res: ZoneJoinResponse) => {
      if (!res.ok) return reject(new Error(`Call accept failed: ${res.error}`));
      setTimeout(resolve, 300);
    });
  });

  if (!botAConnected || !botBConnected) {
    throw new Error('Both bots did not receive call:connected events');
  }
  if (!botAConnected.token || !botBConnected.token) {
    throw new Error('Tokens were not issued in call:connected');
  }
  console.log(`✅ Check 5c PASSED: Call connected. Both bots received tokens for room ${botAConnected.roomName}.`);

  // Leave call
  botA.emit('call:leave');
  await new Promise((r) => setTimeout(r, 200));

  // -------------------------------------------------------------
  // Check 6: Zone join & capacity enforcement
  // -------------------------------------------------------------
  console.log('\n--- Check 6: Call Zones and Capacity Limit ---');
  // Bot A is at (10, 10) outside conference room
  let outsideZoneError: string | undefined;
  await new Promise<void>((resolve) => {
    botA.emit('zone:join', { zoneId: 'conference' }, (res: ZoneJoinResponse) => {
      if (!res.ok) outsideZoneError = res.error;
      resolve();
    });
  });

  if (!outsideZoneError || !outsideZoneError.includes('must be inside')) {
    throw new Error(`Expected rejection when outside room, got: ${outsideZoneError}`);
  }
  console.log('✅ Check 6a PASSED: Join rejected while outside conference room.');

  // Bot A walks into conference room (x: 26, y: 3)
  botA.emit('player:move', { x: 26, y: 3, facing: 'right', officeId });
  await new Promise((r) => setTimeout(r, 300));

  let zoneToken: string | undefined;
  await new Promise<void>((resolve, reject) => {
    botA.emit('zone:join', { zoneId: 'conference' }, (res: ZoneJoinResponse) => {
      if (!res.ok) return reject(new Error(`Join failed while inside room: ${res.error}`));
      zoneToken = res.token;
      resolve();
    });
  });

  if (!zoneToken) {
    throw new Error('Zone join did not return a token');
  }
  console.log('✅ Check 6b PASSED: Bot A inside conference room received token.');

  // Test capacity cap: simulate 9 more participants to fill 10/10 conference room, then 11th rejected
  const extraBots: Socket[] = [];
  for (let i = 2; i <= 10; i++) {
    const b = io(SERVER_URL, {
      transports: ['websocket'],
      auth: { token: `mock-token-extra-${i}` },
    });
    extraBots.push(b);
  }
  await Promise.all(extraBots.map((b) => new Promise((res) => b.on('connect', res))));

  // Join office and position inside conference room
  for (const b of extraBots) {
    b.emit('player:join', { officeId });
  }
  await new Promise((r) => setTimeout(r, 300));
  for (const b of extraBots) {
    b.emit('player:move', { x: 27, y: 4, facing: 'right', officeId });
  }
  await new Promise((r) => setTimeout(r, 300));

  for (const b of extraBots) {
    await new Promise<void>((resolve, reject) => {
      b.emit('zone:join', { zoneId: 'conference' }, (res: ZoneJoinResponse) => {
        if (!res.ok) return reject(new Error(`Extra bot failed to join: ${res.error}`));
        resolve();
      });
    });
  }
  console.log('✅ Filled conference room to 10/10 capacity.');

  // 11th bot attempts to join conference room
  const bot11 = io(SERVER_URL, {
    transports: ['websocket'],
    auth: { token: 'mock-token-bot-11' },
  });
  await new Promise((res) => bot11.on('connect', res));
  bot11.emit('player:join', { officeId });
  await new Promise((r) => setTimeout(r, 200));
  bot11.emit('player:move', { x: 27, y: 4, facing: 'right', officeId });
  await new Promise((r) => setTimeout(r, 200));

  let bot11Error: string | undefined;
  await new Promise<void>((resolve) => {
    bot11.emit('zone:join', { zoneId: 'conference' }, (res: ZoneJoinResponse) => {
      if (!res.ok) bot11Error = res.error;
      resolve();
    });
  });

  if (bot11Error !== 'Room full (10/10)') {
    throw new Error(`Expected "Room full (10/10)", got: ${bot11Error}`);
  }
  console.log('✅ Check 6c PASSED: 11th participant correctly rejected with "Room full (10/10)".');

  // Cleanup
  botA.disconnect();
  botB.disconnect();
  botC.disconnect();
  bot11.disconnect();
  extraBots.forEach((b) => b.disconnect());
  httpServer.close();

  console.log('\n🎉🎉🎉 [Smoke Test] ALL 6 PROMPT 4 VERIFICATION CHECKS PASSED SUCCESSFULLY! 🎉🎉🎉');
  process.exit(0);
}

runPrompt4SmokeTest().catch((err) => {
  console.error('❌ [Smoke Test] Failed with error:', err);
  process.exit(1);
});
