// ============================================================
//  GroupConnect — Shared Socket event types (Prompt 2B)
//  Used by both client and server for strict typing & security
// ============================================================

export const PROXIMITY_TILES = 2; // in tiles (2 tiles = 64 px at 32px/tile)
export const TILE_SIZE = 32; // pixels per tile (upscaled 32x32 standard)

// ---- Appearance (Universal LPC Layers) ------------------------
export type LPCBodyType = 'male' | 'female';

export interface Appearance {
  body: LPCBodyType;
  skin: string;
  hair: string;
  hairColor: string;
  outfit: string;
  shoes?: string;
  accessory?: string;
}

export { sanitizeAppearance, DEFAULT_LPC_APPEARANCE, LPC_BODY_TYPES, LPC_SKIN_TONES, LPC_HAIRSTYLES, LPC_HAIR_COLORS, LPC_OUTFITS } from '../game/lpcManifest';


// ---- Office ID Sanitization (UUID or test room) ----------------
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TEST_ROOM_REGEX = /^[a-z0-9_-]{1,64}$/i;

export function sanitizeOfficeId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (UUID_REGEX.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  // Allow test / smoke IDs in test environments
  if (TEST_ROOM_REGEX.test(trimmed) && (
    trimmed === 'default' ||
    trimmed.startsWith('smoke') ||
    trimmed.startsWith('test')
  )) {
    return trimmed;
  }
  return null;
}

// ---- Player State ---------------------------------------------
export interface PlayerState {
  id: string;             // socket.id
  userId?: string;        // auth user id
  nickname: string;
  x: number;              // tile x
  y: number;              // tile y
  facing: 'left' | 'right';
  appearance: Appearance;
  officeId: string;
}

// ---- Movement payload (client → server) ------------------------
export interface MovePayload {
  x: number;
  y: number;
  facing: 'left' | 'right';
  officeId: string;
}

// ---- Join payload (client → server) ---------------------------
export interface JoinPayload {
  officeId: string;
  // Optional for backwards-compatibility; server always prefers profile lookup
  nickname?: string;
  appearance?: Appearance;
}

// ---- Proximity ------------------------------------------------
export interface NearbyPlayer {
  id: string;
  nickname: string;
  distance: number; // in tiles (Chebyshev)
}

// ---- Chat Types -----------------------------------------------
export interface ChatMessage {
  id: string;
  from: {
    id: string;
    userId?: string;
    nickname: string;
  };
  text: string;
  ts: number;
  private: boolean;
}

export interface ChatSendPayload {
  text: string;
  to: 'nearby' | string[];
}

export interface ChatAckResponse {
  ok: boolean;
  delivered?: number;
  error?: string;
}

// ---- Video / Call Types ---------------------------------------
export interface CallInvitePayload {
  targetId: string;
}

export interface CallIncomingPayload {
  callId: string;
  from: {
    id: string;
    nickname: string;
  };
}

export interface CallAcceptPayload {
  callId: string;
}

export interface CallDeclinePayload {
  callId: string;
  reason?: string;
}

export interface CallConnectedPayload {
  callId: string;
  roomName: string;
  token: string;
  livekitUrl?: string;
}

export interface CallEndedPayload {
  callId: string;
  reason?: string;
}

export interface ZoneJoinPayload {
  zoneId: string;
}

export interface ZoneJoinResponse {
  ok: boolean;
  error?: string;
  token?: string;
  roomName?: string;
  livekitUrl?: string;
}

export interface ZoneStateInfo {
  zoneId: string;
  participantCount: number;
  maxCapacity: number;
  participantNicknames: string[];
}

// ---- Server → Client event map --------------------------------
export interface ServerToClientEvents {
  'player:joined': (player: PlayerState) => void;
  'player:left': (playerId: string) => void;
  'player:moved': (update: { id: string; x: number; y: number; facing: 'left' | 'right' }) => void;
  'office:state': (players: PlayerState[]) => void;
  'office:count': (count: number) => void;
  'proximity:update': (nearby: NearbyPlayer[]) => void;
  'join:response': (response: { ok: boolean; error?: string; officeId?: string }) => void;
  'office:deleted': (officeId: string) => void;

  // Chat
  'chat:message': (message: ChatMessage) => void;
  'chat:error': (error: { message: string }) => void;

  // Calls & Zones
  'call:incoming': (payload: CallIncomingPayload) => void;
  'call:connected': (payload: CallConnectedPayload) => void;
  'call:declined': (payload: CallDeclinePayload) => void;
  'call:ended': (payload: CallEndedPayload) => void;
  'zone:state': (zones: Record<string, ZoneStateInfo>) => void;
  'player:speaking': (payload: { playerId: string; isSpeaking: boolean }) => void;
}

// ---- Client → Server event map --------------------------------
export interface ClientToServerEvents {
  'player:join': (
    payload: JoinPayload,
    callback?: (response: { ok: boolean; error?: string }) => void
  ) => void;
  'player:move': (payload: MovePayload) => void;
  'player:leave': () => void;

  // Chat
  'chat:send': (
    payload: ChatSendPayload,
    callback?: (ack: ChatAckResponse) => void
  ) => void;
  'chat:mute': (payload: { targetUserId: string; muted: boolean }) => void;

  // 1-to-1 Calls
  'call:invite': (
    payload: CallInvitePayload,
    callback?: (res: { ok: boolean; error?: string; callId?: string }) => void
  ) => void;
  'call:accept': (
    payload: CallAcceptPayload,
    callback?: (res: ZoneJoinResponse) => void
  ) => void;
  'call:decline': (payload: CallDeclinePayload) => void;
  'call:leave': () => void;

  // Zone Calls
  'zone:join': (
    payload: ZoneJoinPayload,
    callback?: (res: ZoneJoinResponse) => void
  ) => void;
  'zone:leave': () => void;

  // Speaking indicator broadcast
  'speaking:update': (payload: { isSpeaking: boolean }) => void;
}

// ---- Inter-server ---------------------------------------------
export interface InterServerEvents {}

// ---- Per-socket data on server --------------------------------
export interface SocketData {
  userId: string;
  playerId: string;
  officeId?: string;
  nickname: string;
  appearance: Appearance;
  activeCallId?: string;
  activeZoneId?: string;
}
