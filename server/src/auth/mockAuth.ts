// ============================================================
//  server/src/auth/mockAuth.ts
//  MockAuthProvider for unit tests, bot smoke tests & local dev
// ============================================================

import { AuthProvider, UserProfile } from './types';
import { Appearance, sanitizeAppearance } from '../shared/types';

export class MockAuthProvider implements AuthProvider {
  private users = new Map<string, { userId: string; email?: string }>();
  private profiles = new Map<string, UserProfile>();
  private memberships = new Set<string>(); // "userId:officeId"

  constructor() {
    // Seed default test fixtures with valid LPC appearances
    this.registerUser('test-user-1', 'token-user-1', 'Alice', { body: 'female', skin: 'ivory', hair: 'bob', hairColor: 'brown', outfit: 'outfit_blue_tshirt_jeans' }, 'alice@test.com');
    this.registerUser('test-user-2', 'token-user-2', 'Bob', { body: 'male', skin: 'tan', hair: 'short', hairColor: 'black', outfit: 'outfit_red_polo_khakis' }, 'bob@test.com');
    this.registerUser('smoke-bot-1', 'token-bot-1', 'SmokeTester_1', { body: 'male', skin: 'peach', hair: 'buzzcut', hairColor: 'brown', outfit: 'outfit_green_cardigan_slacks' }, 'bot1@test.com');
    this.registerUser('smoke-bot-2', 'token-bot-2', 'SmokeTester_2', { body: 'female', skin: 'tawny', hair: 'curly_short', hairColor: 'black', outfit: 'outfit_white_shirt_black_slacks' }, 'bot2@test.com');
    this.registerUser('smoke-bot-3', 'token-bot-3', 'SmokeTester_3', { body: 'male', skin: 'bronze', hair: 'afro', hairColor: 'black', outfit: 'outfit_navy_polo_jeans' }, 'bot3@test.com');
  }

  registerUser(userId: string, token: string, nickname: string, appearance: Appearance, email?: string): void {
    this.users.set(token, { userId, email });
    this.profiles.set(userId, {
      id: userId,
      nickname,
      appearance: sanitizeAppearance(appearance),
    });
  }

  addMembership(userId: string, officeId: string): void {
    this.memberships.add(`${userId}:${officeId}`);
  }

  removeMembership(userId: string, officeId: string): void {
    this.memberships.delete(`${userId}:${officeId}`);
  }

  async verifyToken(token: string): Promise<{ userId: string; email?: string } | null> {
    if (!token) return null;

    if (this.users.has(token)) {
      return this.users.get(token)!;
    }

    // Dynamic mock token pattern: "mock-token-<id>" or "token-<id>"
    if (token.startsWith('mock-token-') || token.startsWith('token-')) {
      const id = token.replace(/^(mock-token-|token-)/, '');
      return { userId: id, email: `${id}@test.com` };
    }

    return null;
  }

  async getProfile(userId: string): Promise<UserProfile | null> {
    const existing = this.profiles.get(userId);
    if (existing) return existing;

    return {
      id: userId,
      nickname: `User_${userId.slice(0, 4)}`,
      appearance: sanitizeAppearance(null),
    };
  }

  async checkMembership(userId: string, officeId: string): Promise<boolean> {
    // Exact membership match
    if (this.memberships.has(`${userId}:${officeId}`)) return true;

    // Automatic pass for smoke and default test rooms
    if (officeId === 'default' || officeId.startsWith('smoke') || officeId === 'test-office-allowed') {
      return true;
    }

    return false;
  }
}
