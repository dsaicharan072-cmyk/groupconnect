"use strict";
// ============================================================
//  server/scripts/smoke.ts
//  Multiplayer 3-Bot Smoke Test with AuthProvider tokens
// ============================================================
Object.defineProperty(exports, "__esModule", { value: true });
const socket_io_client_1 = require("socket.io-client");
const index_1 = require("../src/index");
const mockAuth_1 = require("../src/auth/mockAuth");
const PORT = 3099;
const SERVER_URL = process.env.SERVER_URL || `http://localhost:${PORT}`;
async function runThreeBotSmokeTest() {
    console.log('[Smoke Test] Setting up test server with MockAuthProvider...');
    // Start test server instance with MockAuthProvider for deterministic verification
    const mockAuth = new mockAuth_1.MockAuthProvider();
    mockAuth.addMembership('smoke-bot-1', 'smoke-office-uuid');
    mockAuth.addMembership('smoke-bot-2', 'smoke-office-uuid');
    mockAuth.addMembership('smoke-bot-3', 'smoke-office-uuid');
    const { httpServer } = (0, index_1.createRealtimeServer)(mockAuth);
    await new Promise((resolve) => {
        httpServer.listen(PORT, () => {
            console.log(`[Smoke Test] Server listening on ${SERVER_URL}`);
            resolve();
        });
    });
    const officeId = 'smoke-office-uuid';
    console.log('[Smoke Test] Connecting Bot 1, Bot 2, Bot 3 with auth tokens...');
    const bot1 = (0, socket_io_client_1.io)(SERVER_URL, {
        transports: ['websocket'],
        auth: { token: 'token-bot-1' },
    });
    const bot2 = (0, socket_io_client_1.io)(SERVER_URL, {
        transports: ['websocket'],
        auth: { token: 'token-bot-2' },
    });
    const bot3 = (0, socket_io_client_1.io)(SERVER_URL, {
        transports: ['websocket'],
        auth: { token: 'token-bot-3' },
    });
    // 1. Verify all 3 connect
    await Promise.all([
        new Promise((res) => bot1.on('connect', () => res())),
        new Promise((res) => bot2.on('connect', () => res())),
        new Promise((res) => bot3.on('connect', () => res())),
    ]);
    console.log('✅ [Smoke Test] All 3 bots connected with authenticated tokens.');
    // 2. Bot 1 joins
    bot1.emit('player:join', { officeId });
    await new Promise((r) => setTimeout(r, 200));
    // 3. Bot 2 joins, Bot 1 receives player:joined
    await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Bot 2 join timeout')), 4000);
        bot1.once('player:joined', (player) => {
            expectNickname(player.nickname, 'SmokeTester_2');
            console.log(`✅ [Smoke Test] Bot 1 observed join of ${player.nickname}`);
            clearTimeout(timeout);
            resolve();
        });
        bot2.emit('player:join', { officeId });
    });
    // 4. Bot 3 joins, Bot 1 receives player:joined
    await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Bot 3 join timeout')), 4000);
        bot1.once('player:joined', (player) => {
            expectNickname(player.nickname, 'SmokeTester_3');
            console.log(`✅ [Smoke Test] Bot 1 observed join of ${player.nickname}`);
            clearTimeout(timeout);
            resolve();
        });
        bot3.emit('player:join', { officeId });
    });
    // 5. Bot 2 moves, Bot 1 observes movement
    await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Bot 2 move timeout')), 4000);
        bot1.once('player:moved', (update) => {
            console.log(`✅ [Smoke Test] Bot 1 observed movement for player ${update.id} at (${update.x}, ${update.y})`);
            clearTimeout(timeout);
            resolve();
        });
        bot2.emit('player:move', { x: 12, y: 14, facing: 'left', officeId });
    });
    // 6. Bot 3 leaves, Bot 1 observes player:left
    await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Bot 3 leave timeout')), 4000);
        bot1.once('player:left', (playerId) => {
            console.log(`✅ [Smoke Test] Bot 1 observed leave of player ${playerId}`);
            clearTimeout(timeout);
            resolve();
        });
        bot3.emit('player:leave');
    });
    bot1.disconnect();
    bot2.disconnect();
    bot3.disconnect();
    httpServer.close();
    console.log('🎉 [Smoke Test] 3-Bot multiplayer verification PASSED successfully!');
    process.exit(0);
}
function expectNickname(actual, expected) {
    if (actual !== expected) {
        throw new Error(`Expected nickname ${expected}, received ${actual}`);
    }
}
runThreeBotSmokeTest().catch((err) => {
    console.error('❌ [Smoke Test] Failed:', err);
    process.exit(1);
});
//# sourceMappingURL=smoke.js.map