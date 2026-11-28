// ============================================================
//  client/src/services/socket.ts
//  Socket service — singleton wrapper around socket.io-client
//  Falls back gracefully to RealtimeMesh (BroadcastChannel + MQTT)
//  when deployed statically on GitHub Pages without a Node server.
// ============================================================

import { io, Socket } from 'socket.io-client';
import type {
  ServerToClientEvents,
  ClientToServerEvents,
  JoinPayload,
  MovePayload,
} from '../shared/types';
import { realtimeMesh, LOCAL_PEER_ID } from './realtimeMesh';

const EXPLICIT_SERVER_URL = import.meta.env.VITE_SERVER_URL as string | undefined;

export function hasRealtimeServer(): boolean {
  if (EXPLICIT_SERVER_URL && EXPLICIT_SERVER_URL.trim().length > 0) return true;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    return host === 'localhost' || host === '127.0.0.1';
  }
  return false;
}

const SERVER_URL = EXPLICIT_SERVER_URL || 'http://localhost:3001';

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let _socket: AppSocket | null = null;
let _currentToken: string | null = null;

export const LOCAL_TAB_ID = LOCAL_PEER_ID;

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
  if (hasRealtimeServer() && !sock.connected) {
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
  const sock = getSocket();
  if (sock.connected) {
    sock.emit('player:join', payload, callback);
  }
}

export function emitMove(payload: MovePayload): void {
  const sock = getSocket();
  if (sock.connected) {
    sock.emit('player:move', payload);
  }
  realtimeMesh.sendMove(payload.x, payload.y, (payload.facing as any) || 'down');
}

export function emitLeave(): void {
  const sock = getSocket();
  if (sock.connected) {
    sock.emit('player:leave');
  }
  realtimeMesh.disconnect();
}

export function emitRename(newNickname: string): void {
  realtimeMesh.sendRename(newNickname);
}
