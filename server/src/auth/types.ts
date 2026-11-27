// ============================================================
//  server/src/auth/types.ts
//  AuthProvider interface for GroupConnect authentication
// ============================================================

import { Appearance } from '../shared/types';

export interface UserProfile {
  id: string;
  nickname: string;
  appearance: Appearance;
}

export interface AuthProvider {
  /**
   * Verifies the access token provided in the socket connection handshake.
   * Returns the authenticated user's ID (and optional email) or null if invalid.
   */
  verifyToken(token: string): Promise<{ userId: string; email?: string } | null>;

  /**
   * Retrieves the user's nickname and avatar appearance from their profile.
   * Server uses this so clients cannot spoof other players' names or looks.
   */
  getProfile(userId: string): Promise<UserProfile | null>;

  /**
   * Checks if the user has an active membership for the requested office UUID.
   */
  checkMembership(userId: string, officeId: string): Promise<boolean>;
}
