// ============================================================
//  server/src/socket/handlers.ts
//  Socket.IO handlers with AuthProvider verification & room routing
// ============================================================

import { Server, Socket } from 'socket.io';
import {
  ServerToClientEvents,
  ClientToServerEvents,
  InterServerEvents,
  SocketData,
  JoinPayload,
  MovePayload,
  PlayerState,
  sanitizeOfficeId,
  DEFAULT_LPC_APPEARANCE,
  ChatSendPayload,
  CallInvitePayload,
  CallAcceptPayload,
  CallDeclinePayload,
  ZoneJoinPayload,
} from '../shared/types';
import { getOrCreateOffice, deleteOfficeIfEmpty } from '../game/officeRoom';
import { AuthProvider } from '../auth/types';
import { SPAWN_POINT } from '../game/mapData';
import { ChatManager } from '../chat/chatManager';
import { CallManager } from '../video/callManager';
import { LiveKitVideoProvider } from '../video/livekitProvider';

export type AppServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

export type AppSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

// Proximity broadcast interval (ms)
const PROXIMITY_INTERVAL_MS = 500;

export function registerSocketHandlers(
  io: AppServer,
  authProvider: AuthProvider,
  chatManagerInstance?: ChatManager,
  callManagerInstance?: CallManager
): { chatManager: ChatManager; callManager: CallManager } {
  const chatManager = chatManagerInstance || new ChatManager();
  const callManager =
    callManagerInstance || new CallManager(new LiveKitVideoProvider());

  // ---- Handshake Auth Middleware ----------------------------
  io.use(async (socket: AppSocket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;

    if (!token) {
      return next(new Error('Authentication error: Missing token'));
    }

    const authResult = await authProvider.verifyToken(token);
    if (!authResult) {
      return next(new Error('Authentication error: Invalid or expired token'));
    }

    socket.data.userId = authResult.userId;
    socket.data.playerId = socket.id;
    next();
  });

  io.on('connection', (socket: AppSocket) => {
    console.log(`[socket] authenticated user ${socket.data.userId} connected (socket: ${socket.id})`);

    // ---- JOIN OFFICE ----------------------------------------
    socket.on('player:join', async (payload: JoinPayload, callback) => {
      const officeId = sanitizeOfficeId(payload.officeId);

      if (!officeId) {
        const errorMsg = 'Invalid office ID format. Expected UUID.';
        socket.emit('join:response', { ok: false, error: errorMsg });
        if (callback) callback({ ok: false, error: errorMsg });
        return;
      }

      // Check membership in the requested office
      const isMember = await authProvider.checkMembership(socket.data.userId, officeId);
      if (!isMember) {
        const errorMsg = 'You are not a member of this office.';
        console.warn(`[socket] User ${socket.data.userId} denied access to office ${officeId}`);
        socket.emit('join:response', { ok: false, error: errorMsg });
        if (callback) callback({ ok: false, error: errorMsg });
        return;
      }

      // Load profile strictly from server database
      const profile = await authProvider.getProfile(socket.data.userId);
      const nickname = profile?.nickname || 'Alex';
      const appearance = profile?.appearance || DEFAULT_LPC_APPEARANCE;

      // Leave previous office room if user was already in one
      if (socket.data.officeId && socket.data.officeId !== officeId) {
        const prevOfficeId = socket.data.officeId;
        const prevOffice = getOrCreateOffice(prevOfficeId);
        prevOffice.removePlayer(socket.id);
        socket.leave(prevOfficeId);
        socket.to(prevOfficeId).emit('player:left', socket.id);
        io.to(prevOfficeId).emit('office:count', prevOffice.getCount());
        deleteOfficeIfEmpty(prevOfficeId);
      }

      const office = getOrCreateOffice(officeId);

      const player: PlayerState = {
        id: socket.id,
        userId: socket.data.userId,
        nickname,
        x: SPAWN_POINT.x + (Math.random() < 0.5 ? 0 : 1),
        y: SPAWN_POINT.y + (Math.random() < 0.5 ? 0 : 1),
        facing: 'right',
        appearance,
        officeId,
      };

      office.addPlayer(player);
      socket.data.playerId = socket.id;
      socket.data.officeId = officeId;
      socket.data.nickname = nickname;
      socket.data.appearance = appearance;

      socket.join(officeId);

      // Acknowledge join success
      socket.emit('join:response', { ok: true, officeId });
      if (callback) callback({ ok: true });

      // Send initial office snapshot
      socket.emit('office:state', office.getAllPlayers());
      socket.emit('office:count', office.getCount());

      // Send initial proximity and zone state for this office
      socket.emit('proximity:update', office.getNearbyPlayers(socket.id));
      socket.emit('zone:state', callManager.getZoneState(officeId));

      // Broadcast join to peers
      socket.to(officeId).emit('player:joined', player);
      io.to(officeId).emit('office:count', office.getCount());

      console.log(`[office:${officeId}] ${player.nickname} joined (${office.getCount()} online)`);
    });

    // ---- LEAVE OFFICE ---------------------------------------
    socket.on('player:leave', async () => {
      const { officeId, playerId } = socket.data;
      if (!officeId || !playerId) return;

      chatManager.clearPlayer(playerId);
      const cleanup = await callManager.cleanupPlayer(playerId);
      if (cleanup.endedCall && cleanup.endedCall.otherPlayerId) {
        io.to(cleanup.endedCall.otherPlayerId).emit('call:ended', {
          callId: cleanup.endedCall.call.callId,
          reason: 'Participant left office',
        });
      }
      if (cleanup.leftZone) {
        io.to(cleanup.leftZone.officeId).emit(
          'zone:state',
          callManager.getZoneState(cleanup.leftZone.officeId)
        );
      }

      const office = getOrCreateOffice(officeId);
      office.removePlayer(playerId);
      socket.leave(officeId);
      socket.data.officeId = undefined;

      socket.to(officeId).emit('player:left', playerId);
      io.to(officeId).emit('office:count', office.getCount());
      deleteOfficeIfEmpty(officeId);

      console.log(`[office:${officeId}] ${playerId} left (returned to lobby)`);
    });

    // Move rate limiter: max 30 moves per second per socket to prevent packet flooding at scale
    let moveCount = 0;
    let moveResetAt = Date.now() + 1000;

    // ---- MOVE -----------------------------------------------
    socket.on('player:move', async (payload: MovePayload) => {
      const { officeId } = socket.data;
      if (!officeId) return;

      // Rate limit check
      const now = Date.now();
      if (now > moveResetAt) {
        moveCount = 0;
        moveResetAt = now + 1000;
      }
      moveCount++;
      if (moveCount > 30) {
        return; // Drop excess packet flood
      }

      // Coordinate sanity validation
      if (
        typeof payload.x !== 'number' ||
        typeof payload.y !== 'number' ||
        !Number.isFinite(payload.x) ||
        !Number.isFinite(payload.y)
      ) {
        return;
      }

      const office = getOrCreateOffice(officeId);
      const ok = office.updatePlayer(
        socket.id,
        payload.x,
        payload.y,
        payload.facing
      );
      if (!ok) return;

      const player = office.getPlayer(socket.id);
      if (player) {
        // Check if player walked out of a call zone
        const boundaryResult = await callManager.checkZoneBoundary(player);
        if (boundaryResult?.leftZoneId) {
          socket.emit('call:ended', {
            callId: boundaryResult.leftZoneId,
            reason: 'You walked outside the call zone',
          });
          io.to(officeId).emit('zone:state', callManager.getZoneState(officeId));
        }
      }

      socket.to(officeId).emit('player:moved', {
        id: socket.id,
        x: payload.x,
        y: payload.y,
        facing: payload.facing,
      });
    });

    // ---- CHAT: SEND -----------------------------------------
    socket.on('chat:send', (payload: ChatSendPayload, callback) => {
      const { officeId } = socket.data;
      if (!officeId) {
        const error = 'Cannot send chat while not in an office';
        socket.emit('chat:error', { message: error });
        if (callback) callback({ ok: false, error });
        return;
      }

      const office = getOrCreateOffice(officeId);
      const sender = office.getPlayer(socket.id);
      if (!sender) {
        const error = 'Sender not found in office';
        socket.emit('chat:error', { message: error });
        if (callback) callback({ ok: false, error });
        return;
      }

      // Query candidate recipients via SpatialGrid (O(k) where k << N)
      const candidates = office.getSpatialGrid().getNearbyCandidateIds(sender.x, sender.y, 1);
      const result = chatManager.processMessage(
        sender,
        payload.text,
        payload.to,
        office.getPlayersMap(),
        candidates
      );

      if (!result.ok || !result.message || !result.recipients) {
        const errorMsg = result.error || 'Failed to send chat';
        socket.emit('chat:error', { message: errorMsg });
        if (callback) callback({ ok: false, error: errorMsg });
        return;
      }

      // Dispatch to each recipient
      for (const recipient of result.recipients) {
        io.to(recipient.id).emit('chat:message', result.message);
      }

      // Ack to sender
      const deliveredCount = result.recipients.length;
      if (callback) {
        callback({ ok: true, delivered: deliveredCount });
      }
    });

    // ---- CHAT: MUTE -----------------------------------------
    socket.on('chat:mute', (payload: { targetUserId: string; muted: boolean }) => {
      chatManager.setMute(socket.id, payload.targetUserId, payload.muted);
      if (socket.data.userId) {
        chatManager.setMute(socket.data.userId, payload.targetUserId, payload.muted);
      }
    });

    // ---- CALL: INVITE (1-to-1) ------------------------------
    socket.on('call:invite', async (payload: CallInvitePayload, callback) => {
      const { officeId } = socket.data;
      if (!officeId) {
        if (callback) callback({ ok: false, error: 'Not in an office' });
        return;
      }

      const office = getOrCreateOffice(officeId);
      const caller = office.getPlayer(socket.id);
      const callee = office.getPlayer(payload.targetId);

      if (!caller || !callee) {
        const error = 'Target player not found in office';
        if (callback) callback({ ok: false, error });
        return;
      }

      const inviteResult = await callManager.startInvite(
        caller,
        callee,
        (callId, callerId, calleeId) => {
          io.to(callerId).emit('call:declined', { callId, reason: 'Call timed out' });
          io.to(calleeId).emit('call:ended', { callId, reason: 'Call timed out' });
        }
      );

      if (!inviteResult.ok || !inviteResult.callId) {
        if (callback) callback({ ok: false, error: inviteResult.error });
        return;
      }

      // Notify callee
      io.to(callee.id).emit('call:incoming', {
        callId: inviteResult.callId,
        from: {
          id: caller.id,
          nickname: caller.nickname,
        },
      });

      if (callback) {
        callback({ ok: true, callId: inviteResult.callId });
      }
    });

    // ---- CALL: ACCEPT (1-to-1) ------------------------------
    socket.on('call:accept', async (payload: CallAcceptPayload, callback) => {
      const result = await callManager.acceptCall(payload.callId, socket.id);
      if (!result.ok || !result.call) {
        if (callback) callback({ ok: false, error: result.error });
        return;
      }

      // Notify caller
      io.to(result.call.caller.id).emit('call:connected', {
        callId: result.call.callId,
        roomName: result.roomName!,
        token: result.callerToken!,
        livekitUrl: result.livekitUrl,
      });

      // Notify callee (socket)
      socket.emit('call:connected', {
        callId: result.call.callId,
        roomName: result.roomName!,
        token: result.calleeToken!,
        livekitUrl: result.livekitUrl,
      });

      if (callback) {
        callback({
          ok: true,
          token: result.calleeToken,
          roomName: result.roomName,
          livekitUrl: result.livekitUrl,
        });
      }
    });

    // ---- CALL: DECLINE (1-to-1) -----------------------------
    socket.on('call:decline', (payload: CallDeclinePayload) => {
      const res = callManager.declineCall(payload.callId, socket.id, payload.reason);
      if (res.otherPlayerId) {
        io.to(res.otherPlayerId).emit('call:declined', {
          callId: payload.callId,
          reason: payload.reason || 'Call declined',
        });
      }
    });

    // ---- CALL: LEAVE (1-to-1) -------------------------------
    socket.on('call:leave', async () => {
      const res = await callManager.endCall(socket.id, 'User ended the call');
      if (res?.call) {
        socket.emit('call:ended', { callId: res.call.callId });
        if (res.otherPlayerId) {
          io.to(res.otherPlayerId).emit('call:ended', {
            callId: res.call.callId,
            reason: 'Other player ended the call',
          });
        }
      }
    });

    // ---- ZONE: JOIN (Group Call) ----------------------------
    socket.on('zone:join', async (payload: ZoneJoinPayload, callback) => {
      const { officeId } = socket.data;
      if (!officeId) {
        if (callback) callback({ ok: false, error: 'Not in an office' });
        return;
      }

      const office = getOrCreateOffice(officeId);
      const player = office.getPlayer(socket.id);
      if (!player) {
        if (callback) callback({ ok: false, error: 'Player not found in office' });
        return;
      }

      const res = await callManager.joinZone(player, payload.zoneId);
      if (!res.ok) {
        if (callback) callback({ ok: false, error: res.error });
        return;
      }

      // Broadcast updated zone states to everyone in the office
      io.to(officeId).emit('zone:state', callManager.getZoneState(officeId));

      if (callback) {
        callback({
          ok: true,
          token: res.token,
          roomName: res.roomName,
          livekitUrl: res.livekitUrl,
        });
      }
    });

    // ---- ZONE: LEAVE ----------------------------------------
    socket.on('zone:leave', async () => {
      const res = await callManager.leaveZone(socket.id);
      if (res) {
        io.to(res.officeId).emit('zone:state', callManager.getZoneState(res.officeId));
      }
    });

    // ---- SPEAKING: UPDATE -----------------------------------
    socket.on('speaking:update', (payload: { isSpeaking: boolean }) => {
      const { officeId } = socket.data;
      if (officeId) {
        socket.to(officeId).emit('player:speaking', {
          playerId: socket.id,
          isSpeaking: payload.isSpeaking,
        });
      }
    });

    // ---- DISCONNECT -----------------------------------------
    socket.on('disconnect', async () => {
      const { officeId, playerId } = socket.data;
      if (!officeId || !playerId) return;

      chatManager.clearPlayer(playerId);
      const cleanup = await callManager.cleanupPlayer(playerId);
      if (cleanup.endedCall && cleanup.endedCall.otherPlayerId) {
        io.to(cleanup.endedCall.otherPlayerId).emit('call:ended', {
          callId: cleanup.endedCall.call.callId,
          reason: 'Other participant disconnected',
        });
      }
      if (cleanup.leftZone) {
        io.to(cleanup.leftZone.officeId).emit(
          'zone:state',
          callManager.getZoneState(cleanup.leftZone.officeId)
        );
      }

      const office = getOrCreateOffice(officeId);
      office.removePlayer(playerId);

      io.to(officeId).emit('player:left', playerId);
      io.to(officeId).emit('office:count', office.getCount());

      deleteOfficeIfEmpty(officeId);
      console.log(`[office:${officeId}] ${playerId} disconnected (${office.getCount()} online)`);
    });
  });

  // ---- Periodic Proximity Broadcast (Change-detected for 1000+ scale) ----
  const proximityTimer = setInterval(() => {
    io.sockets.sockets.forEach((socket: AppSocket) => {
      const { officeId, playerId } = socket.data;
      if (!officeId || !playerId) return;

      const office = getOrCreateOffice(officeId);
      const nearby = office.getNearbyPlayersIfChanged(playerId);
      // Only emit when nearby set or distances actually change
      if (nearby !== null) {
        socket.emit('proximity:update', nearby);
      }
    });
  }, PROXIMITY_INTERVAL_MS);
  proximityTimer.unref();

  return { chatManager, callManager };
}

