// ============================================================
//  server/src/video/callManager.ts
//  Manages 1-to-1 video calls, zone calls, capacity and LiveKit tokens
// ============================================================

import { PlayerState, ZoneStateInfo, PROXIMITY_TILES } from '../shared/types';
import { ROOMS, RoomDefinition, getRoomForPosition } from '../game/mapData';
import { chebyshevDistance } from '../game/proximity';
import { VideoProvider } from './videoProvider';
import crypto from 'crypto';

export interface ActiveCall {
  callId: string;
  officeId: string;
  caller: PlayerState;
  callee: PlayerState;
  status: 'ringing' | 'active';
  roomName?: string;
  timeoutHandle?: NodeJS.Timeout;
}

export class CallManager {
  private videoProvider: VideoProvider;
  private maxVideoParticipants: number;

  // Active 1-to-1 calls: callId -> ActiveCall
  private calls = new Map<string, ActiveCall>();

  // Player lookup: playerId -> callId
  private playerCallMap = new Map<string, string>();

  // Zone call memberships: officeId -> Map<zoneId, Set<string (playerIds)>>
  private zoneParticipants = new Map<string, Map<string, Map<string, string>>>(); // officeId -> zoneId -> (playerId -> nickname)

  // Player zone lookup: playerId -> { officeId, zoneId, roomName }
  private playerZoneMap = new Map<string, { officeId: string; zoneId: string; roomName: string }>();

  constructor(videoProvider: VideoProvider, maxVideoParticipants?: number) {
    this.videoProvider = videoProvider;
    this.maxVideoParticipants =
      maxVideoParticipants ??
      parseInt(process.env.MAX_VIDEO_PARTICIPANTS || '40', 10);
  }

  getVideoProvider(): VideoProvider {
    return this.videoProvider;
  }

  isConfigured(): boolean {
    return this.videoProvider.isConfigured();
  }

  /**
   * Calculates total video participants across all 1-to-1 calls and zones.
   */
  getTotalParticipants(): number {
    let count = 0;
    for (const call of this.calls.values()) {
      if (call.status === 'active') {
        count += 2;
      }
    }
    for (const officeZones of this.zoneParticipants.values()) {
      for (const members of officeZones.values()) {
        count += members.size;
      }
    }
    return count;
  }

  // ============================================================
  //  1-to-1 Calls (B1)
  // ============================================================

  async startInvite(
    caller: PlayerState,
    callee: PlayerState,
    onTimeout: (callId: string, callerId: string, calleeId: string) => void
  ): Promise<{ ok: boolean; error?: string; callId?: string }> {
    if (!this.videoProvider.isConfigured()) {
      return { ok: false, error: 'Video is not configured' };
    }

    // Check capacity cap
    if (this.getTotalParticipants() + 2 > this.maxVideoParticipants) {
      return { ok: false, error: 'Video is busy' };
    }

    // Verify distance <= 2 tiles at that moment
    const dist = chebyshevDistance(caller.x, caller.y, callee.x, callee.y);
    if (dist > PROXIMITY_TILES) {
      return { ok: false, error: 'Target player is too far away to start a video call' };
    }

    // Check if either is already in a call
    if (this.playerCallMap.has(caller.id)) {
      await this.endCall(caller.id, 'Started another call');
    }
    if (this.playerCallMap.has(callee.id)) {
      return { ok: false, error: `${callee.nickname} is already in a call` };
    }

    const callId = `call-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const timeoutHandle = setTimeout(() => {
      this.declineCall(callId, callee.id, 'Call timed out');
      onTimeout(callId, caller.id, callee.id);
    }, 30000); // 30-second timeout

    const call: ActiveCall = {
      callId,
      officeId: caller.officeId,
      caller,
      callee,
      status: 'ringing',
      timeoutHandle,
    };

    this.calls.set(callId, call);
    this.playerCallMap.set(caller.id, callId);
    this.playerCallMap.set(callee.id, callId);

    return { ok: true, callId };
  }

  async acceptCall(callId: string, calleeId: string): Promise<{
    ok: boolean;
    error?: string;
    callerToken?: string;
    calleeToken?: string;
    roomName?: string;
    livekitUrl?: string;
    call?: ActiveCall;
  }> {
    const call = this.calls.get(callId);
    if (!call) {
      return { ok: false, error: 'Call not found or already ended' };
    }

    if (call.callee.id !== calleeId) {
      return { ok: false, error: 'Unauthorized to accept this call' };
    }

    if (call.timeoutHandle) {
      clearTimeout(call.timeoutHandle);
      call.timeoutHandle = undefined;
    }

    if (!this.videoProvider.isConfigured()) {
      this.calls.delete(callId);
      this.playerCallMap.delete(call.caller.id);
      this.playerCallMap.delete(call.callee.id);
      return { ok: false, error: 'Video is not configured' };
    }

    const roomName = `call-${call.officeId}-${call.callId}`;
    call.roomName = roomName;
    call.status = 'active';

    try {
      const callerToken = await this.videoProvider.createToken({
        roomName,
        identity: call.caller.userId || call.caller.id,
        name: call.caller.nickname,
        ttlSeconds: 600, // 10 minutes
      });

      const calleeToken = await this.videoProvider.createToken({
        roomName,
        identity: call.callee.userId || call.callee.id,
        name: call.callee.nickname,
        ttlSeconds: 600, // 10 minutes
      });

      return {
        ok: true,
        callerToken,
        calleeToken,
        roomName,
        livekitUrl: this.videoProvider.getLivekitUrl(),
        call,
      };
    } catch (err: any) {
      this.calls.delete(callId);
      this.playerCallMap.delete(call.caller.id);
      this.playerCallMap.delete(call.callee.id);
      return { ok: false, error: err?.message || 'Failed to generate video tokens' };
    }
  }

  declineCall(callId: string, declinerId: string, reason: string = 'Call declined'): {
    ok: boolean;
    call?: ActiveCall;
    otherPlayerId?: string;
  } {
    const call = this.calls.get(callId);
    if (!call) return { ok: false };

    if (call.timeoutHandle) {
      clearTimeout(call.timeoutHandle);
      call.timeoutHandle = undefined;
    }

    this.calls.delete(callId);
    this.playerCallMap.delete(call.caller.id);
    this.playerCallMap.delete(call.callee.id);

    const otherPlayerId = declinerId === call.callee.id ? call.caller.id : call.callee.id;
    return { ok: true, call, otherPlayerId };
  }

  async endCall(playerId: string, reason: string = 'Call ended'): Promise<{
    ok: boolean;
    call?: ActiveCall;
    otherPlayerId?: string;
    roomName?: string;
  } | undefined> {
    const callId = this.playerCallMap.get(playerId);
    if (!callId) return undefined;

    const call = this.calls.get(callId);
    if (!call) {
      this.playerCallMap.delete(playerId);
      return undefined;
    }

    if (call.timeoutHandle) {
      clearTimeout(call.timeoutHandle);
    }

    this.calls.delete(callId);
    this.playerCallMap.delete(call.caller.id);
    this.playerCallMap.delete(call.callee.id);

    // Eject from LiveKit if room was active
    if (call.roomName) {
      await this.videoProvider.removeParticipant(
        call.roomName,
        call.caller.userId || call.caller.id
      );
      await this.videoProvider.removeParticipant(
        call.roomName,
        call.callee.userId || call.callee.id
      );
    }

    const otherPlayerId = playerId === call.caller.id ? call.callee.id : call.caller.id;
    return {
      ok: true,
      call,
      otherPlayerId,
      roomName: call.roomName,
    };
  }

  // ============================================================
  //  Group Calls in Call Zones (B2)
  // ============================================================

  private getOfficeZones(officeId: string): Map<string, Map<string, string>> {
    if (!this.zoneParticipants.has(officeId)) {
      this.zoneParticipants.set(officeId, new Map());
    }
    return this.zoneParticipants.get(officeId)!;
  }

  private getZoneMembers(officeId: string, zoneId: string): Map<string, string> {
    const officeZones = this.getOfficeZones(officeId);
    if (!officeZones.has(zoneId)) {
      officeZones.set(zoneId, new Map());
    }
    return officeZones.get(zoneId)!;
  }

  async joinZone(player: PlayerState, zoneId: string): Promise<{
    ok: boolean;
    error?: string;
    token?: string;
    roomName?: string;
    livekitUrl?: string;
  }> {
    if (!this.videoProvider.isConfigured()) {
      return { ok: false, error: 'Video is not configured' };
    }

    const zoneDef = ROOMS.find((r) => r.id === zoneId);
    if (!zoneDef || !zoneDef.call) {
      return { ok: false, error: 'Zone is not a video call zone' };
    }

    // 1. Verify player is currently inside zone coordinates on server
    const currentRoom = getRoomForPosition(player.x, player.y);
    if (!currentRoom || currentRoom.id !== zoneId) {
      return { ok: false, error: 'You must be inside the room to join its video call' };
    }

    // 2. Check zone capacity
    const members = this.getZoneMembers(player.officeId, zoneId);
    const maxCapacity = zoneDef.maxCapacity || 10;
    if (members.size >= maxCapacity && !members.has(player.id)) {
      return { ok: false, error: `Room full (${members.size}/${maxCapacity})` };
    }

    // 3. Check server-wide participant cap
    if (!members.has(player.id) && this.getTotalParticipants() + 1 > this.maxVideoParticipants) {
      return { ok: false, error: 'Video is busy' };
    }

    // Leave any other zone if previously joined
    await this.leaveZone(player.id);

    const roomName = `zone-${player.officeId}-${zoneId}`;

    try {
      const token = await this.videoProvider.createToken({
        roomName,
        identity: player.userId || player.id,
        name: player.nickname,
        ttlSeconds: 600, // 10 minutes
      });

      members.set(player.id, player.nickname);
      this.playerZoneMap.set(player.id, {
        officeId: player.officeId,
        zoneId,
        roomName,
      });

      return {
        ok: true,
        token,
        roomName,
        livekitUrl: this.videoProvider.getLivekitUrl(),
      };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Failed to create zone token' };
    }
  }

  async leaveZone(playerId: string): Promise<{
    officeId: string;
    zoneId: string;
    roomName: string;
    userIdOrId: string;
  } | undefined> {
    const record = this.playerZoneMap.get(playerId);
    if (!record) return undefined;

    this.playerZoneMap.delete(playerId);
    const members = this.getZoneMembers(record.officeId, record.zoneId);
    members.delete(playerId);

    await this.videoProvider.removeParticipant(record.roomName, playerId);

    return {
      officeId: record.officeId,
      zoneId: record.zoneId,
      roomName: record.roomName,
      userIdOrId: playerId,
    };
  }

  /**
   * Called when player moves: checks if player was in a zone call but has walked out.
   */
  async checkZoneBoundary(player: PlayerState): Promise<{
    leftZoneId?: string;
    officeId?: string;
  } | undefined> {
    const record = this.playerZoneMap.get(player.id);
    if (!record) return undefined;

    const currentRoom = getRoomForPosition(player.x, player.y);
    if (!currentRoom || currentRoom.id !== record.zoneId) {
      // Player left the room boundary!
      await this.leaveZone(player.id);
      return {
        leftZoneId: record.zoneId,
        officeId: record.officeId,
      };
    }
    return undefined;
  }

  getZoneState(officeId: string): Record<string, ZoneStateInfo> {
    const result: Record<string, ZoneStateInfo> = {};
    const callZones = ROOMS.filter((r) => r.call);

    for (const r of callZones) {
      const members = this.getZoneMembers(officeId, r.id);
      result[r.id] = {
        zoneId: r.id,
        participantCount: members.size,
        maxCapacity: r.maxCapacity || 10,
        participantNicknames: Array.from(members.values()),
      };
    }
    return result;
  }

  getActiveCallForPlayer(playerId: string): ActiveCall | undefined {
    const callId = this.playerCallMap.get(playerId);
    return callId ? this.calls.get(callId) : undefined;
  }

  getActiveZoneForPlayer(playerId: string): { officeId: string; zoneId: string } | undefined {
    return this.playerZoneMap.get(playerId);
  }

  async cleanupPlayer(playerId: string): Promise<{
    endedCall?: { call: ActiveCall; otherPlayerId?: string };
    leftZone?: { officeId: string; zoneId: string };
  }> {
    const callRes = await this.endCall(playerId, 'Player disconnected');
    const zoneRes = await this.leaveZone(playerId);

    return {
      endedCall: callRes?.call ? { call: callRes.call, otherPlayerId: callRes.otherPlayerId } : undefined,
      leftZone: zoneRes ? { officeId: zoneRes.officeId, zoneId: zoneRes.zoneId } : undefined,
    };
  }
}
