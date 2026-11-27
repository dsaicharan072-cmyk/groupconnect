// ============================================================
//  server/src/tests/chat.test.ts
//  Unit tests for proximity recipient filtering, rate limiter, and mute
// ============================================================

import { RateLimiter } from '../chat/rateLimiter';
import { ChatManager } from '../chat/chatManager';
import { PlayerState, DEFAULT_LPC_APPEARANCE } from '../shared/types';

describe('Chat Unit Tests', () => {
  describe('RateLimiter', () => {
    it('allows up to 5 messages within 5 seconds and blocks the 6th', () => {
      const limiter = new RateLimiter({ maxRequests: 5, windowMs: 5000 });
      const now = 10000;

      for (let i = 0; i < 5; i++) {
        const res = limiter.checkAndConsume('player-1', now + i * 100);
        expect(res.allowed).toBe(true);
      }

      // 6th message within 5s window should be rejected
      const sixth = limiter.checkAndConsume('player-1', now + 600);
      expect(sixth.allowed).toBe(false);
      expect(sixth.retryAfterMs).toBeGreaterThan(0);

      // After window expires (> 5s later), should be allowed again
      const afterWindow = limiter.checkAndConsume('player-1', now + 5100);
      expect(afterWindow.allowed).toBe(true);
    });
  });

  describe('ChatManager: Recipient Filter and Mute', () => {
    const makePlayer = (id: string, x: number, y: number, nickname: string): PlayerState => ({
      id,
      userId: `user-${id}`,
      nickname,
      x,
      y,
      facing: 'right',
      appearance: DEFAULT_LPC_APPEARANCE,
      officeId: 'office-1',
    });

    let chatManager: ChatManager;
    let playersMap: Map<string, PlayerState>;
    let playerA: PlayerState;
    let playerB: PlayerState;
    let playerC: PlayerState;

    beforeEach(() => {
      chatManager = new ChatManager();
      playersMap = new Map();

      // Player A at (10, 10)
      playerA = makePlayer('A', 10, 10, 'Alice');
      // Player B at (11, 11) -> Chebyshev distance = 1 (nearby <= 2)
      playerB = makePlayer('B', 11, 11, 'Bob');
      // Player C at (20, 20) -> Chebyshev distance = 10 (far away > 2)
      playerC = makePlayer('C', 20, 20, 'Charlie');

      playersMap.set(playerA.id, playerA);
      playersMap.set(playerB.id, playerB);
      playersMap.set(playerC.id, playerC);
    });

    it('sends to nearby: recipient B receives it, C does not', () => {
      const result = chatManager.processMessage(playerA, 'Hello nearby!', 'nearby', playersMap);
      expect(result.ok).toBe(true);
      expect(result.recipients?.map((p) => p.id)).toEqual(['B']);
      expect(result.isPrivate).toBe(false);
    });

    it('sends to specific list [B, C]: only B receives it because C is not nearby', () => {
      const result = chatManager.processMessage(playerA, 'Direct message', ['B', 'C'], playersMap);
      expect(result.ok).toBe(true);
      expect(result.recipients?.map((p) => p.id)).toEqual(['B']);
      expect(result.isPrivate).toBe(true);
    });

    it('does not deliver messages to players who muted the sender', () => {
      // Bob mutes Alice
      chatManager.setMute(playerB.id, playerA.id, true);
      expect(chatManager.isMuted(playerB.id, playerA.id)).toBe(true);

      const result = chatManager.processMessage(playerA, 'Can you hear me?', 'nearby', playersMap);
      expect(result.ok).toBe(true);
      expect(result.recipients?.length).toBe(0);
    });

    it('rejects empty messages and messages exceeding 500 characters', () => {
      const emptyRes = chatManager.processMessage(playerA, '   ', 'nearby', playersMap);
      expect(emptyRes.ok).toBe(false);
      expect(emptyRes.error).toMatch(/empty/i);

      const longText = 'x'.repeat(501);
      const longRes = chatManager.processMessage(playerA, longText, 'nearby', playersMap);
      expect(longRes.ok).toBe(false);
      expect(longRes.error).toMatch(/exceeds/i);
    });
  });
});
