// ============================================================
//  client/src/services/socket.ts
//  Socket service — singleton wrapper around socket.io-client
//  With BroadcastChannel peer mesh for universal local multiplayer
// ============================================================

import { io, Socket } from 'socket.io-client';
import type {
  ServerToClientEvents,
  ClientToServerEvents,
  JoinPayload,
  MovePayload,
  PlayerState,
} from '../shared/types';

const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:3001';

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let _socket: AppSocket | null = null;
let _currentToken: string | null = null;
let _meshChannel: BroadcastChannel | null = null;

// Track active local tab ID
export const LOCAL_TAB_ID = typeof window !== 'undefined'
  ? (window.sessionStorage.getItem('gc_tab_id') || (() => {
      const id = 'peer_' + Math.random().toString(36).substring(2, 9);
      window.sessionStorage.setItem('gc_tab_id', id);
      return id;
    })())
  : 'server_tab';

export function getMeshChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined') return null;
  if (!_meshChannel) {
    try {
      _meshChannel = new BroadcastChannel('groupconnect_universal_mesh');
    } catch {
      _meshChannel = null;
    }
  }
  return _meshChannel;
}

export function getSocket(token?: string): AppSocket {
  const authToken = token || _currentToken || localStorage.getItem('groupconnect_auth_token') || 'token-user-1';

  if (!_socket || _currentToken !== authToken) {
    if (_socket) {
      _socket.disconnect();
    }
    _currentToken = authToken;
    _socket = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: false,
      auth: { token: authToken },
    });
  }
  if (typeof window !== 'undefined') {
    (window as any).getSocket = () => _socket;
  }
  return _socket;
}

export function connectSocket(token?: string): AppSocket {
  const sock = getSocket(token);
  if (!sock.connected) {
    sock.connect();
  }
  return sock;
}

export function disconnectSocket(): void {
  if (_socket) {
    _socket.disconnect();
    _socket = null;
    _currentToken = null;
  }
}

export function emitJoin(
  payload: JoinPayload,
  callback?: (response: { ok: boolean; error?: string }) => void
): void {
  getSocket().emit('player:join', payload, callback);
  const ch = getMeshChannel();
  if (ch) {
    ch.postMessage({
      type: 'mesh:join',
      tabId: LOCAL_TAB_ID,
      payload,
    });
  }
}

export function emitMove(payload: MovePayload): void {
  getSocket().emit('player:move', payload);
  const ch = getMeshChannel();
  if (ch) {
    ch.postMessage({
      type: 'mesh:move',
      tabId: LOCAL_TAB_ID,
      payload,
    });
  }
}

export function emitLeave(): void {
  getSocket().emit('player:leave');
  const ch = getMeshChannel();
  if (ch) {
    ch.postMessage({
      type: 'mesh:leave',
      tabId: LOCAL_TAB_ID,
    });
  }
}

export function emitRename(newNickname: string): void {
  const ch = getMeshChannel();
  if (ch) {
    ch.postMessage({
      type: 'mesh:rename',
      tabId: LOCAL_TAB_ID,
      nickname: newNickname,
    });
  }
}
