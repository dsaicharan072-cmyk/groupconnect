// ============================================================
//  client/src/services/chatService.ts
//  Manages in-memory proximity chat history, toasts, and mute state
// ============================================================

import { getSocket } from './socket';
import { realtimeMesh, LOCAL_PEER_ID } from './realtimeMesh';
import type { ChatMessage, ChatAckResponse } from '../shared/types';

let _chatHistory: ChatMessage[] = [];
let _unreadCount = 0;
let _lastChatError: string | null = null;
let _mutedUsers = new Set<string>();
let _reconnectTimer: any = null;

// Listeners
type MessageListener = (msg: ChatMessage) => void;
type ErrorListener = (error: string) => void;
type HistoryListener = (history: ChatMessage[], unread: number) => void;

const messageListeners = new Set<MessageListener>();
const errorListeners = new Set<ErrorListener>();
const historyListeners = new Set<HistoryListener>();

function notifyHistory(): void {
  for (const listener of historyListeners) {
    listener([..._chatHistory], _unreadCount);
  }
}

export function initChatSocketListeners(): void {
  const socket = getSocket();

  socket.off('chat:message');
  socket.off('chat:error');

  socket.on('chat:message', (msg: ChatMessage) => {
    // Check if muted locally
    if (msg.from.userId && _mutedUsers.has(msg.from.userId)) return;
    if (msg.from.id && _mutedUsers.has(msg.from.id)) return;

    _chatHistory.push(msg);
    _unreadCount++;
    notifyHistory();

    for (const listener of messageListeners) {
      listener(msg);
    }
  });

  socket.on('chat:error', (err: { message: string }) => {
    _lastChatError = err.message;
    for (const listener of errorListeners) {
      listener(err.message);
    }
  });
}

export function receiveMeshChatMessage(msg: ChatMessage): void {
  if (msg.from.userId && _mutedUsers.has(msg.from.userId)) return;
  if (msg.from.id && _mutedUsers.has(msg.from.id)) return;

  _chatHistory.push(msg);
  _unreadCount++;
  notifyHistory();

  for (const listener of messageListeners) {
    listener(msg);
  }
}

export function sendChatMessage(
  text: string,
  to: 'nearby' | string[],
  senderNickname: string = 'You'
): Promise<ChatAckResponse> {
  return new Promise((resolve) => {
    const socket = getSocket();
    if (socket && socket.connected) {
      socket.emit('chat:send', { text, to }, (ack: ChatAckResponse) => {
        if (!ack.ok) {
          _lastChatError = ack.error || 'Failed to send message';
        } else {
          _lastChatError = null;
          const localMsg: ChatMessage = {
            id: `sent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            from: {
              id: socket.id || LOCAL_PEER_ID,
              nickname: senderNickname,
            },
            text,
            ts: Date.now(),
            private: Array.isArray(to),
          };
          _chatHistory.push(localMsg);
          notifyHistory();
        }
        resolve(ack);
      });
      return;
    }

    // Serverless / Static Mesh mode (BroadcastChannel + MQTT)
    _lastChatError = null;
    const localMsg: ChatMessage = {
      id: `mesh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      from: {
        id: LOCAL_PEER_ID,
        nickname: senderNickname,
      },
      text,
      ts: Date.now(),
      private: Array.isArray(to),
    };
    _chatHistory.push(localMsg);
    notifyHistory();

    // Show local speech bubble too
    for (const listener of messageListeners) {
      listener(localMsg);
    }

    realtimeMesh.sendChat(localMsg);
    resolve({ ok: true });
  });
}

export function toggleMutePlayer(targetIdOrUserId: string, muted: boolean): void {
  if (muted) {
    _mutedUsers.add(targetIdOrUserId);
  } else {
    _mutedUsers.delete(targetIdOrUserId);
  }
  const socket = getSocket();
  if (socket && socket.connected) {
    socket.emit('chat:mute', { targetUserId: targetIdOrUserId, muted });
  }
}

export function isPlayerMuted(targetIdOrUserId: string): boolean {
  return _mutedUsers.has(targetIdOrUserId);
}

export function getChatHistory(): ChatMessage[] {
  return [..._chatHistory];
}

export function getUnreadCount(): number {
  return _unreadCount;
}

export function markAllAsRead(): void {
  _unreadCount = 0;
  notifyHistory();
}

export function getLastChatError(): string | null {
  return _lastChatError;
}

export function onChatMessage(listener: MessageListener): () => void {
  messageListeners.add(listener);
  return () => messageListeners.delete(listener);
}

export function onChatError(listener: ErrorListener): () => void {
  errorListeners.add(listener);
  return () => errorListeners.delete(listener);
}

export function onHistoryChange(listener: HistoryListener): () => void {
  historyListeners.add(listener);
  listener([..._chatHistory], _unreadCount);
  return () => historyListeners.delete(listener);
}

/**
 * Called when connection drops. Keeps history for up to 60s.
 */
export function handleDisconnect(): void {
  if (_reconnectTimer) clearTimeout(_reconnectTimer);
  _reconnectTimer = setTimeout(() => {
    clearChatHistory();
  }, 60000);
}

/**
 * Called on reconnect before 60s. Cancels clear timer.
 */
export function handleReconnect(): void {
  if (_reconnectTimer) {
    clearTimeout(_reconnectTimer);
    _reconnectTimer = null;
  }
}

export function addMockMessage(msg: ChatMessage): void {
  _chatHistory.push(msg);
  notifyHistory();
}

/**
 * Called on explicit leave of office: clears in-memory history completely.
 */
export function clearChatHistory(): void {
  if (_reconnectTimer) {
    clearTimeout(_reconnectTimer);
    _reconnectTimer = null;
  }
  _chatHistory = [];
  _unreadCount = 0;
  _lastChatError = null;
  _mutedUsers.clear();
  notifyHistory();
}
