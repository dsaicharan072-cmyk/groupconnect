// ============================================================
//  server/src/index.ts
//  GroupConnect realtime server entry point
// ============================================================

import 'dotenv/config';
import express from 'express';
import { createServer, Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import {
  ServerToClientEvents,
  ClientToServerEvents,
  InterServerEvents,
  SocketData,
} from './shared/types';
import { registerSocketHandlers } from './socket/handlers';
import { AuthProvider } from './auth/types';
import { SupabaseAuthProvider } from './auth/supabaseAuth';
import { MockAuthProvider } from './auth/mockAuth';

import { VideoProvider } from './video/videoProvider';
import { LiveKitVideoProvider } from './video/livekitProvider';
import { MockVideoProvider } from './video/mockVideoProvider';
import { ChatManager } from './chat/chatManager';
import { CallManager } from './video/callManager';
import { getOffice } from './game/officeRoom';
import { getRoomForPosition, ROOMS } from './game/mapData';

const PORT = parseInt(process.env.PORT ?? '3001', 10);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';

export interface ServerOptions {
  authProvider?: AuthProvider;
  videoProvider?: VideoProvider;
  adapter?: any;
}

export function createRealtimeServer(
  customAuthOrOptions?: AuthProvider | ServerOptions,
  customVideo?: VideoProvider
): {
  app: express.Express;
  httpServer: HttpServer;
  io: Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
  authProvider: AuthProvider;
  videoProvider: VideoProvider;
  chatManager: ChatManager;
  callManager: CallManager;
} {
  let customAuth: AuthProvider | undefined;
  let customAdapter: any | undefined;

  if (customAuthOrOptions && typeof customAuthOrOptions === 'object' && ('authProvider' in customAuthOrOptions || 'adapter' in customAuthOrOptions || 'videoProvider' in customAuthOrOptions)) {
    const opts = customAuthOrOptions as ServerOptions;
    customAuth = opts.authProvider;
    customVideo = opts.videoProvider || customVideo;
    customAdapter = opts.adapter;
  } else if (customAuthOrOptions) {
    customAuth = customAuthOrOptions as AuthProvider;
  }

  const app = express();
  app.use(cors({ origin: CLIENT_ORIGIN }));
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  const httpServer = createServer(app);

  const io = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
  >(httpServer, {
    cors: {
      origin: CLIENT_ORIGIN,
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
    perMessageDeflate: false, // High throughput: disables per-message compression to maximize packet ops/sec
    pingInterval: 25000,
    pingTimeout: 20000,
    maxHttpBufferSize: 1e6,
  });

  if (customAdapter) {
    io.adapter(customAdapter);
  }

  let authProvider: AuthProvider;
  if (customAuth) {
    authProvider = customAuth;
  } else if (
    process.env.SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
    process.env.NODE_ENV !== 'test'
  ) {
    console.log('[Auth] Initializing SupabaseAuthProvider with service role');
    authProvider = new SupabaseAuthProvider(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );
  } else {
    console.log('[Auth] Initializing MockAuthProvider');
    authProvider = new MockAuthProvider();
  }

  let videoProvider: VideoProvider;
  if (customVideo) {
    videoProvider = customVideo;
  } else if (
    process.env.LIVEKIT_URL &&
    process.env.LIVEKIT_API_KEY &&
    process.env.LIVEKIT_API_SECRET
  ) {
    console.log('[Video] Initializing LiveKitVideoProvider');
    videoProvider = new LiveKitVideoProvider();
  } else {
    console.log('[Video] LiveKit credentials missing; video will report unconfigured');
    videoProvider = new LiveKitVideoProvider('', '', '');
  }

  const chatManager = new ChatManager();
  const callManager = new CallManager(videoProvider);

  registerSocketHandlers(io, authProvider, chatManager, callManager);

  // ---- POST /livekit/token -----------------------------------
  // Strict server-side token generation. Never accepts room from client!
  app.post('/livekit/token', async (req, res) => {
    const authHeader = req.headers.authorization;
    const rawToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7)
      : (req.body?.token as string | undefined);

    if (!rawToken) {
      return res.status(401).json({ error: 'Missing authentication token' });
    }

    const authResult = await authProvider.verifyToken(rawToken);
    if (!authResult) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    if (!videoProvider.isConfigured()) {
      return res.status(503).json({ error: 'Video is not configured' });
    }

    // Never accept client-supplied room name!
    if (req.body?.roomName || req.body?.room) {
      return res.status(400).json({ error: 'Room names cannot be chosen by client' });
    }

    const { officeId, zoneId, callId } = req.body;
    if (!officeId) {
      return res.status(400).json({ error: 'officeId is required' });
    }

    const isMember = await authProvider.checkMembership(authResult.userId, officeId);
    if (!isMember) {
      return res.status(403).json({ error: 'Not a member of this office' });
    }

    const profile = await authProvider.getProfile(authResult.userId);
    const nickname = profile?.nickname || 'Player';

    // 1. Zone token request
    if (zoneId) {
      const office = getOffice(officeId);
      if (!office) {
        return res.status(404).json({ error: 'Office is not currently active' });
      }

      // Find player by userId in the office
      const players = office.getAllPlayers();
      const player = players.find((p) => p.userId === authResult.userId);
      if (!player) {
        return res.status(400).json({ error: 'Player must be online in the office' });
      }

      const zoneDef = ROOMS.find((r) => r.id === zoneId);
      if (!zoneDef || !zoneDef.call) {
        return res.status(400).json({ error: 'Specified zone is not a call zone' });
      }

      // Check position: player must be inside the zone
      const currentRoom = getRoomForPosition(player.x, player.y);
      if (!currentRoom || currentRoom.id !== zoneId) {
        return res.status(403).json({ error: 'Player is not inside the zone' });
      }

      const joinRes = await callManager.joinZone(player, zoneId);
      if (!joinRes.ok) {
        return res.status(400).json({ error: joinRes.error });
      }

      return res.json({
        token: joinRes.token,
        roomName: joinRes.roomName,
        livekitUrl: joinRes.livekitUrl,
      });
    }

    // 2. 1-to-1 Call token request
    if (callId) {
      const call = callManager.getActiveCallForPlayer(authResult.userId);
      if (!call || call.callId !== callId) {
        return res.status(404).json({ error: 'Active call not found' });
      }

      const roomName = `call-${officeId}-${callId}`;
      const token = await videoProvider.createToken({
        roomName,
        identity: authResult.userId,
        name: nickname,
        ttlSeconds: 600,
      });

      return res.json({
        token,
        roomName,
        livekitUrl: videoProvider.getLivekitUrl(),
      });
    }

    return res.status(400).json({ error: 'Must specify either zoneId or callId' });
  });

  // Serve client static build in production if available
  const clientDistPaths = [
    path.resolve(__dirname, '../../client/dist'),
    path.resolve(__dirname, '../client/dist'),
    path.resolve(process.cwd(), 'client/dist'),
  ];
  const clientDist = clientDistPaths.find((p) => fs.existsSync(p));

  if (clientDist) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      // Don't intercept API or livekit routes
      if (req.path.startsWith('/livekit') || req.path.startsWith('/health') || req.path.startsWith('/socket.io')) {
        return next();
      }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  return { app, httpServer, io, authProvider, videoProvider, chatManager, callManager };
}

const isDirectRun = Boolean(
  process.argv[1] &&
  (process.argv[1].endsWith('index.ts') || process.argv[1].endsWith('index.js'))
);

if (isDirectRun && process.env.NODE_ENV !== 'test') {
  const { httpServer } = createRealtimeServer();
  httpServer.listen(PORT, () => {
    console.log(`[GroupConnect server] listening on http://localhost:${PORT}`);
  });
}
