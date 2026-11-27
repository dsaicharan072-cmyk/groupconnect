// ============================================================
//  server/src/chat/chatManager.ts
//  Proximity chat filtering, rate limiting, and session mutes
// ============================================================

import { PlayerState, ChatMessage, PROXIMITY_TILES } from '../shared/types';
import { chebyshevDistance } from '../game/proximity';
import { RateLimiter } from './rateLimiter';
import crypto from 'crypto';

export interface ChatFilterResult {
  ok: boolean;
  error?: string;
  recipients?: PlayerState[];
  isPrivate?: boolean;
  message?: ChatMessage;
}

export class ChatManager {
  private rateLimiter: RateLimiter;
  // Map of listenerId -> Set of muted senderIds
  private mutedSenders = new Map<string, Set<string>>();

  constructor(rateLimiter?: RateLimiter) {
    this.rateLimiter = rateLimiter || new RateLimiter({ maxRequests: 5, windowMs: 5000 });
  }

  /**
   * Sets or toggles mute status for a listener towards a target sender.
   */
  setMute(listenerId: string, targetSenderId: string, muted: boolean): void {
    if (!this.mutedSenders.has(listenerId)) {
      this.mutedSenders.set(listenerId, new Set());
    }
    const set = this.mutedSenders.get(listenerId)!;
    if (muted) {
      set.add(targetSenderId);
    } else {
      set.delete(targetSenderId);
    }
  }

  isMuted(listenerId: string, senderId: string): boolean {
    const set = this.mutedSenders.get(listenerId);
    return Boolean(set && set.has(senderId));
  }

  clearPlayer(playerId: string): void {
    this.mutedSenders.delete(playerId);
    for (const [, set] of this.mutedSenders) {
      set.delete(playerId);
    }
    this.rateLimiter.reset(playerId);
  }

  /**
   * Process a chat message from sender.
   * Performs validation, rate limit check, and computes recipient list.
   */
  processMessage(
    sender: PlayerState,
    rawText: string,
    to: 'nearby' | string[],
    allPlayers: Map<string, PlayerState>,
    candidateIds?: Set<string>
  ): ChatFilterResult {
    // 1. Text validation (1 - 500 chars after trim)
    if (typeof rawText !== 'string') {
      return { ok: false, error: 'Chat text must be a string' };
    }
    const text = rawText.trim();
    if (text.length === 0) {
      return { ok: false, error: 'Chat text cannot be empty' };
    }
    if (text.length > 500) {
      return { ok: false, error: 'Chat text exceeds maximum length of 500 characters' };
    }

    // 2. Rate limiting (max 5 per 5 seconds)
    const rateCheck = this.rateLimiter.checkAndConsume(sender.id);
    if (!rateCheck.allowed) {
      const waitSec = Math.ceil((rateCheck.retryAfterMs ?? 1000) / 1000);
      return {
        ok: false,
        error: `Rate limit exceeded. Please wait ${waitSec}s before sending again.`,
      };
    }

    // 3. Find sender's current nearby players (Chebyshev <= 2 tiles)
    // Uses candidateIds from SpatialGrid when available for O(k) efficiency at scale
    const nearbyMap = new Map<string, PlayerState>();
    const idsToCheck = candidateIds ? candidateIds : allPlayers.keys();
    for (const id of idsToCheck) {
      if (id === sender.id) continue;
      const player = allPlayers.get(id);
      if (!player) continue;
      const dist = chebyshevDistance(sender.x, sender.y, player.x, player.y);
      if (dist <= PROXIMITY_TILES) {
        nearbyMap.set(id, player);
      }
    }

    // 4. Determine candidate recipients
    let candidates: PlayerState[] = [];
    const isPrivate = Array.isArray(to);

    if (to === 'nearby') {
      candidates = Array.from(nearbyMap.values());
    } else if (Array.isArray(to)) {
      for (const targetId of to) {
        const candidate = nearbyMap.get(targetId);
        if (candidate) {
          candidates.push(candidate);
        }
      }
    } else {
      return { ok: false, error: 'Invalid "to" recipient parameter' };
    }

    // 5. Filter out anyone who has muted the sender
    const finalRecipients = candidates.filter((recipient) => {
      // Check both socket ID and userId if available
      const mutedBySocket = this.isMuted(recipient.id, sender.id);
      const mutedByUser =
        recipient.userId && sender.userId
          ? this.isMuted(recipient.userId, sender.userId)
          : false;
      return !mutedBySocket && !mutedByUser;
    });

    // 6. Build the message object (never stored in database)
    const message: ChatMessage = {
      id: crypto.randomUUID ? crypto.randomUUID() : `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      from: {
        id: sender.id,
        userId: sender.userId,
        nickname: sender.nickname,
      },
      text,
      ts: Date.now(),
      private: isPrivate,
    };

    return {
      ok: true,
      recipients: finalRecipients,
      isPrivate,
      message,
    };
  }
}
