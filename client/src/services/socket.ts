// ============================================================
//  client/src/services/socket.ts
//  Socket service — singleton wrapper around socket.io-client
//  Attaches Supabase access token in connection handshake
// ============================================================

import { io, Socket } from 'socket.io-client';
import type {
  ServerToClientEvents,
  ClientToServerEvents,
  JoinPayload,
  MovePayload,
} from '../shared/types';

const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:3001';

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let _socket: AppSocket | null = null;
let _currentToken: string | null = null;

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
}

export function emitMove(payload: MovePayload): void {
  getSocket().emit('player:move', payload);
}

export function emitLeave(): void {
  getSocket().emit('player:leave');
}
