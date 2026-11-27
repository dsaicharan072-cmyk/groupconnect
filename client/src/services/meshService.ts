// ============================================================
//  client/src/services/meshService.ts
//  Browser BroadcastChannel Mesh for Instant Real-Time Cross-Tab / Cross-Window Sync
//  Allows multiple tabs/windows on the same office URL to experience real-time
//  multiplayer movement, presence, chat, and name changes like Gather.town!
// ============================================================

import type { PlayerState, ChatMessage, Appearance } from '../shared/types';
import { getSocket } from './socket';

interface MeshMessage {
  type: 'presence' | 'move' | 'chat' | 'rename' | 'leave';
  senderId: string;
  officeId: string;
  payload: any;
  ts: number;
}

let _channel: BroadcastChannel | null = null;
let _currentOfficeId: string = 'default';
let _localPlayerId: string = '';
let _localNickname: string = '';
let _localAppearance: Appearance | null = null;
let _localPos = { x: 18, y: 22, facing: 'down' };

const _knownPeers = new Map<string, PlayerState>();

export function initMeshSync(
  officeId: string,
  localPlayer: {
    id: string;
    nickname: string;
    appearance: Appearance;
    x?: number;
    y?: number;
    facing?: string;
  },
  handlers: {
    onPeerJoined?: (peer: PlayerState) => void;
    onPeerMoved?: (peer: { id: string; x: number; y: number; facing: string }) => void;
    onPeerLeft?: (peerId: string) => void;
    onPeerRename?: (peerId: string, newNick: string) => void;
    onPeerChat?: (msg: ChatMessage) => void;
  }
) {
  if (typeof window === 'undefined' || !window.BroadcastChannel) return;

  _currentOfficeId = officeId;
  _localPlayerId = localPlayer.id;
  _localNickname = localPlayer.nickname;
  _localAppearance = localPlayer.appearance;
  if (localPlayer.x !== undefined && localPlayer.y !== undefined) {
    _localPos.x = localPlayer.x;
    _localPos.y = localPlayer.y;
  }
  if (localPlayer.facing) {
    _localPos.facing = localPlayer.facing;
  }

  if (_channel) {
    try {
      _channel.close();
    } catch {}
  }

  const channelName = `groupconnect_office_mesh_${officeId}`;
  _channel = new BroadcastChannel(channelName);

  _channel.onmessage = (event: MessageEvent<MeshMessage>) => {
    const data = event.data;
    if (!data || data.senderId === _localPlayerId || data.officeId !== _currentOfficeId) {
      return;
    }

    if (data.type === 'presence') {
      const peer: PlayerState = data.payload;
      _knownPeers.set(peer.id, peer);
      handlers.onPeerJoined?.(peer);

      // Reply with our own presence so the newcomer gets our state immediately
      broadcastMesh('presence', {
        id: _localPlayerId,
        nickname: _localNickname,
        appearance: _localAppearance,
        x: _localPos.x,
        y: _localPos.y,
        facing: _localPos.facing,
        officeId: _currentOfficeId,
      });
    } else if (data.type === 'move') {
      const { id, x, y, facing } = data.payload;
      const peer = _knownPeers.get(id);
      if (peer) {
        peer.x = x;
        peer.y = y;
        peer.facing = facing;
      }
      handlers.onPeerMoved?.({ id, x, y, facing });
    } else if (data.type === 'rename') {
      const { id, newNick } = data.payload;
      const peer = _knownPeers.get(id);
      if (peer) {
        peer.nickname = newNick;
      }
      handlers.onPeerRename?.(id, newNick);
    } else if (data.type === 'chat') {
      handlers.onPeerChat?.(data.payload);
    } else if (data.type === 'leave') {
      _knownPeers.delete(data.payload.id);
      handlers.onPeerLeft?.(data.payload.id);
    }
  };

  // Announce presence to all other open tabs in the same office room
  broadcastMesh('presence', {
    id: _localPlayerId,
    nickname: _localNickname,
    appearance: _localAppearance,
    x: _localPos.x,
    y: _localPos.y,
    facing: _localPos.facing,
    officeId: _currentOfficeId,
  });

  // Also hook window beforeunload to announce departure
  window.addEventListener('beforeunload', handleUnload);
}

function handleUnload() {
  if (_channel && _localPlayerId) {
    try {
      broadcastMesh('leave', { id: _localPlayerId });
    } catch {}
  }
}

export function broadcastMeshMove(x: number, y: number, facing: string) {
  _localPos.x = x;
  _localPos.y = y;
  _localPos.facing = facing;
  broadcastMesh('move', {
    id: _localPlayerId,
    x,
    y,
    facing,
  });
}

export function broadcastMeshRename(newNick: string) {
  _localNickname = newNick;
  broadcastMesh('rename', {
    id: _localPlayerId,
    newNick,
  });
}

export function broadcastMeshChat(msg: ChatMessage) {
  broadcastMesh('chat', msg);
}

function broadcastMesh(type: MeshMessage['type'], payload: any) {
  if (!_channel) return;
  try {
    _channel.postMessage({
      type,
      senderId: _localPlayerId,
      officeId: _currentOfficeId,
      payload,
      ts: Date.now(),
    });
  } catch (err) {
    console.warn('[MeshService] PostMessage failed:', err);
  }
}

export function teardownMeshSync() {
  if (typeof window !== 'undefined') {
    window.removeEventListener('beforeunload', handleUnload);
  }
  if (_channel && _localPlayerId) {
    try {
      broadcastMesh('leave', { id: _localPlayerId });
      _channel.close();
    } catch {}
  }
  _channel = null;
  _knownPeers.clear();
}
