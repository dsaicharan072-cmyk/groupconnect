// ============================================================
//  server/src/tests/video.test.ts
//  Unit tests for CallManager, zone capacity, and /livekit/token endpoint
// ============================================================

import request from 'supertest';
import { CallManager } from '../video/callManager';
import { MockVideoProvider } from '../video/mockVideoProvider';
import { MockAuthProvider } from '../auth/mockAuth';
import { createRealtimeServer } from '../index';
import { PlayerState, DEFAULT_LPC_APPEARANCE } from '../shared/types';
import { getOrCreateOffice } from '../game/officeRoom';

describe('Video & CallManager Unit Tests', () => {
  const makePlayer = (id: string, x: number, y: number, officeId: string = 'test-office'): PlayerState => ({
    id,
    userId: `user-${id}`,
    nickname: `User-${id}`,
    x,
    y,
    facing: 'right',
    appearance: DEFAULT_LPC_APPEARANCE,
    officeId,
  });

  describe('1-to-1 Calls', () => {
    let mockProvider: MockVideoProvider;
    let callManager: CallManager;

    beforeEach(() => {
      mockProvider = new MockVideoProvider(true);
      callManager = new CallManager(mockProvider, 40);
    });

    it('rejects invite if callee is farther than 2 tiles', async () => {
      const caller = makePlayer('p1', 5, 5);
      const calleeFar = makePlayer('p2', 15, 15);

      const res = await callManager.startInvite(caller, calleeFar, () => {});
      expect(res.ok).toBe(false);
      expect(res.error).toMatch(/too far/i);
    });

    it('allows invite if within 2 tiles and produces valid tokens on accept', async () => {
      const caller = makePlayer('p1', 5, 5);
      const calleeNear = makePlayer('p2', 6, 6); // Chebyshev dist = 1

      const inviteRes = await callManager.startInvite(caller, calleeNear, () => {});
      expect(inviteRes.ok).toBe(true);
      expect(inviteRes.callId).toBeDefined();

      const acceptRes = await callManager.acceptCall(inviteRes.callId!, calleeNear.id);
      expect(acceptRes.ok).toBe(true);
      expect(acceptRes.callerToken).toBeDefined();
      expect(acceptRes.calleeToken).toBeDefined();
      expect(acceptRes.roomName).toContain(`call-test-office-${inviteRes.callId!}`);
    });
  });

  describe('Zone Calls & Capacity Enforcement', () => {
    let mockProvider: MockVideoProvider;
    let callManager: CallManager;

    beforeEach(() => {
      mockProvider = new MockVideoProvider(true);
      callManager = new CallManager(mockProvider, 40);
    });

    it('rejects joining a zone call when player is outside the room coordinates', async () => {
      // Conference room is x: 25..34, y: 1..7.
      // Player is at x: 10, y: 10 (Open workspace)
      const outsidePlayer = makePlayer('p1', 10, 10);
      const res = await callManager.joinZone(outsidePlayer, 'conference');
      expect(res.ok).toBe(false);
      expect(res.error).toMatch(/must be inside the room/i);
    });

    it('allows joining conference room and enforces capacity limit of 10', async () => {
      // Conference room: maxCapacity = 10
      // Create 10 players inside conference room (x: 26, y: 3)
      for (let i = 1; i <= 10; i++) {
        const p = makePlayer(`p-${i}`, 26, 3);
        const joinRes = await callManager.joinZone(p, 'conference');
        expect(joinRes.ok).toBe(true);
        expect(joinRes.roomName).toBe('zone-test-office-conference');
      }

      // The 11th player tries to join
      const p11 = makePlayer('p-11', 26, 3);
      const rejectRes = await callManager.joinZone(p11, 'conference');
      expect(rejectRes.ok).toBe(false);
      expect(rejectRes.error).toBe('Room full (10/10)');
    });

    it('ejects player when they walk outside the zone boundary', async () => {
      const player = makePlayer('p1', 26, 3);
      await callManager.joinZone(player, 'conference');

      const stateBefore = callManager.getZoneState('test-office');
      expect(stateBefore['conference'].participantCount).toBe(1);

      // Player moves to hallway (x: 26, y: 10)
      player.x = 26;
      player.y = 10;

      const boundaryRes = await callManager.checkZoneBoundary(player);
      expect(boundaryRes?.leftZoneId).toBe('conference');

      const stateAfter = callManager.getZoneState('test-office');
      expect(stateAfter['conference'].participantCount).toBe(0);
      expect(mockProvider.removedParticipants.length).toBe(1);
    });
  });

  describe('Server-wide Participant Cap', () => {
    it('rejects joins with "Video is busy" when server cap is reached', async () => {
      const mockProvider = new MockVideoProvider(true);
      // Set cap to 2 participants
      const callManager = new CallManager(mockProvider, 2);

      const p1 = makePlayer('p1', 26, 3);
      const p2 = makePlayer('p2', 26, 3);
      const p3 = makePlayer('p3', 26, 3);

      expect((await callManager.joinZone(p1, 'conference')).ok).toBe(true);
      expect((await callManager.joinZone(p2, 'conference')).ok).toBe(true);

      const busyRes = await callManager.joinZone(p3, 'conference');
      expect(busyRes.ok).toBe(false);
      expect(busyRes.error).toBe('Video is busy');
    });
  });

  describe('POST /livekit/token Endpoint Security', () => {
    let app: any;
    let authProvider: MockAuthProvider;
    let mockVideo: MockVideoProvider;

    beforeEach(() => {
      authProvider = new MockAuthProvider();
      mockVideo = new MockVideoProvider(true);
      const server = createRealtimeServer(authProvider, mockVideo);
      app = server.app;
    });

    it('rejects requests with missing or invalid token', async () => {
      const res = await request(app).post('/livekit/token').send({});
      expect(res.status).toBe(401);

      const resInvalid = await request(app)
        .post('/livekit/token')
        .set('Authorization', 'Bearer invalid-token')
        .send({ officeId: 'default' });
      expect(resInvalid.status).toBe(401);
    });

    it('rejects requests that attempt to specify a custom room name', async () => {
      const res = await request(app)
        .post('/livekit/token')
        .set('Authorization', 'Bearer token-user-1')
        .send({ officeId: 'default', roomName: 'hacked-room' });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/cannot be chosen by client/i);
    });

    it('rejects if player is not inside the requested zone', async () => {
      // Put test-user-1 into office 'default' at position (10, 10)
      const office = getOrCreateOffice('default');
      office.addPlayer({
        id: 'sock-1',
        userId: 'test-user-1',
        nickname: 'Alice',
        x: 10,
        y: 10,
        facing: 'right',
        appearance: DEFAULT_LPC_APPEARANCE,
        officeId: 'default',
      });

      const res = await request(app)
        .post('/livekit/token')
        .set('Authorization', 'Bearer token-user-1')
        .send({ officeId: 'default', zoneId: 'conference' });

      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/not inside the zone/i);
    });

    it('issues token when player is verified inside the conference room', async () => {
      const office = getOrCreateOffice('default');
      office.addPlayer({
        id: 'sock-1',
        userId: 'test-user-1',
        nickname: 'Alice',
        x: 27,
        y: 3, // Inside conference room
        facing: 'right',
        appearance: DEFAULT_LPC_APPEARANCE,
        officeId: 'default',
      });

      const res = await request(app)
        .post('/livekit/token')
        .set('Authorization', 'Bearer token-user-1')
        .send({ officeId: 'default', zoneId: 'conference' });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();
      expect(res.body.roomName).toBe('zone-default-conference');
    });
  });
});
