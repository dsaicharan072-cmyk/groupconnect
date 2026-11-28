// ============================================================
//  client/src/services/realtimeMesh.ts
//  Hybrid Cross-Device + Cross-Tab Real-Time Multiplayer Mesh
//  Uses BroadcastChannel (0ms local tabs) + MQTT over WSS
//  (cross-device/cross-network on static GitHub Pages)
// ============================================================

import mqtt, { type MqttClient } from 'mqtt';
import type { Appearance, ChatMessage, PlayerState } from '../shared/types';

export interface MeshPeer {
  id: string;
  nickname: string;
  appearance: Appearance;
  x: number;
  y: number;
  facing: 'left' | 'right' | 'up' | 'down';
  officeId: string;
  lastSeen: number;
}

export interface MeshCallbacks {
  onPeerJoined: (peer: PlayerState) => void;
  onPeerMoved: (update: { id: string; x: number; y: number; facing: 'left' | 'right' | 'up' | 'down' }) => void;
  onPeerRenamed: (id: string, nickname: string) => void;
  onPeerLeft: (id: string) => void;
  onChatMessage: (msg: ChatMessage) => void;
  onConnectionChange?: (connected: boolean) => void;
}

interface WirePacket {
  type: 'join' | 'announce' | 'move' | 'rename' | 'chat' | 'leave' | 'heartbeat';
  senderId: string;
  officeId: string;
  ts: number;
  payload: any;
}

const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

// Unique per-tab/per-session peer ID
export const LOCAL_PEER_ID: string = (() => {
  if (typeof window === 'undefined') return 'server_peer';
  let id = window.sessionStorage.getItem('gc_peer_id');
  if (!id) {
    id = 'p_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36).slice(-4);
    window.sessionStorage.setItem('gc_peer_id', id);
  }
  return id;
})();

class RealtimeMeshService {
  private client: MqttClient | null = null;
  private bc: BroadcastChannel | null = null;
  private officeId = 'universal-demo-office';
  private topic = '';
  private callbacks: MeshCallbacks | null = null;
  private peers = new Map<string, MeshPeer>();
  private seenPackets = new Map<string, number>();
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;
  private unloadHandler: (() => void) | null = null;

  private localState: {
    nickname: string;
    appearance: Appearance;
    x: number;
    y: number;
    facing: 'left' | 'right' | 'up' | 'down';
  } | null = null;

  public connect(
    officeId: string,
    local: {
      nickname: string;
      appearance: Appearance;
      x: number;
      y: number;
      facing: 'left' | 'right' | 'up' | 'down';
    },
    callbacks: MeshCallbacks
  ): void {
    this.disconnect();

    this.officeId = officeId || 'universal-demo-office';
    this.topic = `groupconnect/v2/office/${this.officeId}`;
    this.localState = { ...local };
    this.callbacks = callbacks;
    this.peers.clear();
    this.seenPackets.clear();

    // 1. Setup BroadcastChannel for instant 0ms same-browser multi-tab sync
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        this.bc = new BroadcastChannel(`gc_mesh_${this.officeId}`);
        this.bc.onmessage = (ev: MessageEvent<WirePacket>) => {
          this.handlePacket(ev.data);
        };
      } catch {
        this.bc = null;
      }
    }

    // 2. Setup MQTT over WSS for cross-device / cross-network real-time sync
    this.connectMqtt(0);

    // 3. Heartbeat & stale peer pruning
    this.heartbeatTimer = setInterval(() => {
      if (this.localState) {
        this.publish('heartbeat', {
          nickname: this.localState.nickname,
          appearance: this.localState.appearance,
          x: this.localState.x,
          y: this.localState.y,
          facing: this.localState.facing,
        });
      }
    }, 6000);

    this.cleanupTimer = setInterval(() => {
      const now = Date.now();
      for (const [id, peer] of this.peers.entries()) {
        if (now - peer.lastSeen > 20000) {
          this.peers.delete(id);
          this.callbacks?.onPeerLeft(id);
        }
      }
      // Prune packet deduplication cache
      for (const [k, ts] of this.seenPackets.entries()) {
        if (now - ts > 10000) this.seenPackets.delete(k);
      }
    }, 5000);

    // 4. Send leave on tab close
    if (typeof window !== 'undefined') {
      this.unloadHandler = () => {
        this.publish('leave', {});
      };
      window.addEventListener('beforeunload', this.unloadHandler);
    }

    // 5. Announce join immediately via BroadcastChannel
    this.publish('join', this.localState);
  }

  private connectMqtt(brokerIndex: number): void {
    if (brokerIndex >= BROKERS.length) {
      this.callbacks?.onConnectionChange?.(false);
      return;
    }

    const url = BROKERS[brokerIndex];
    try {
      const client = mqtt.connect(url, {
        clientId: `${LOCAL_PEER_ID}_${Math.random().toString(36).slice(2, 6)}`,
        clean: true,
        connectTimeout: 8000,
        reconnectPeriod: 5000,
        keepalive: 30,
      });

      this.client = client;

      client.on('connect', () => {
        client.subscribe(this.topic, { qos: 0 }, (err) => {
          if (!err) {
            this.callbacks?.onConnectionChange?.(true);
            if (this.localState) {
              this.publish('join', this.localState);
            }
          }
        });
      });

      client.on('message', (_topic, message) => {
        try {
          const packet = JSON.parse(message.toString()) as WirePacket;
          this.handlePacket(packet);
        } catch {
          // ignore malformed packet
        }
      });

      client.on('error', () => {
        if (this.client === client && !client.connected) {
          client.end(true);
          this.connectMqtt(brokerIndex + 1);
        }
      });
    } catch {
      this.connectMqtt(brokerIndex + 1);
    }
  }

  private handlePacket(packet: WirePacket): void {
    if (!packet || packet.senderId === LOCAL_PEER_ID || packet.officeId !== this.officeId) {
      return;
    }

    // Deduplicate packets received on both BroadcastChannel and MQTT
    const dedupKey = `${packet.senderId}:${packet.type}:${packet.ts}`;
    if (packet.type !== 'move' && this.seenPackets.has(dedupKey)) {
      return;
    }
    this.seenPackets.set(dedupKey, Date.now());

    const now = Date.now();

    switch (packet.type) {
      case 'join':
      case 'announce':
      case 'heartbeat': {
        const p = packet.payload || {};
        const existing = this.peers.get(packet.senderId);
        if (!existing) {
          const newPeer: MeshPeer = {
            id: packet.senderId,
            nickname: p.nickname || 'Colleague',
            appearance: p.appearance || this.localState?.appearance,
            x: typeof p.x === 'number' ? p.x : 18,
            y: typeof p.y === 'number' ? p.y : 22,
            facing: p.facing || 'down',
            officeId: this.officeId,
            lastSeen: now,
          };
          this.peers.set(packet.senderId, newPeer);
          this.callbacks?.onPeerJoined({
            id: newPeer.id,
            nickname: newPeer.nickname,
            appearance: newPeer.appearance,
            x: newPeer.x,
            y: newPeer.y,
            facing: newPeer.facing === 'right' ? 'right' : 'left',
            officeId: this.officeId,
          });
        } else {
          existing.lastSeen = now;
          if (p.nickname && p.nickname !== existing.nickname) {
            existing.nickname = p.nickname;
            this.callbacks?.onPeerRenamed(packet.senderId, p.nickname);
          }
          if (typeof p.x === 'number' && typeof p.y === 'number' && (p.x !== existing.x || p.y !== existing.y)) {
            existing.x = p.x;
            existing.y = p.y;
            existing.facing = p.facing || existing.facing;
            this.callbacks?.onPeerMoved({
              id: packet.senderId,
              x: existing.x,
              y: existing.y,
              facing: existing.facing,
            });
          }
        }

        // Reply with our current state when a new peer joins
        if (packet.type === 'join' && this.localState) {
          this.publish('announce', this.localState);
        }
        break;
      }

      case 'move': {
        const p = packet.payload || {};
        const existing = this.peers.get(packet.senderId);
        if (existing) {
          existing.x = p.x;
          existing.y = p.y;
          existing.facing = p.facing || 'down';
          existing.lastSeen = now;
          this.callbacks?.onPeerMoved({
            id: packet.senderId,
            x: p.x,
            y: p.y,
            facing: p.facing || 'down',
          });
        } else {
          // Peer joined before we connected — create them immediately
          const newPeer: MeshPeer = {
            id: packet.senderId,
            nickname: p.nickname || 'Colleague',
            appearance: p.appearance || this.localState?.appearance,
            x: p.x,
            y: p.y,
            facing: p.facing || 'down',
            officeId: this.officeId,
            lastSeen: now,
          };
          this.peers.set(packet.senderId, newPeer);
          this.callbacks?.onPeerJoined({
            id: newPeer.id,
            nickname: newPeer.nickname,
            appearance: newPeer.appearance,
            x: newPeer.x,
            y: newPeer.y,
            facing: newPeer.facing === 'right' ? 'right' : 'left',
            officeId: this.officeId,
          });
        }
        break;
      }

      case 'rename': {
        const newNick = packet.payload?.nickname;
        if (newNick) {
          const existing = this.peers.get(packet.senderId);
          if (existing) existing.nickname = newNick;
          this.callbacks?.onPeerRenamed(packet.senderId, newNick);
        }
        break;
      }

      case 'chat': {
        const msg = packet.payload as ChatMessage;
        if (msg && msg.text) {
          this.callbacks?.onChatMessage(msg);
        }
        break;
      }

      case 'leave': {
        if (this.peers.has(packet.senderId)) {
          this.peers.delete(packet.senderId);
          this.callbacks?.onPeerLeft(packet.senderId);
        }
        break;
      }
    }
  }

  private publish(type: WirePacket['type'], payload: any): void {
    const packet: WirePacket = {
      type,
      senderId: LOCAL_PEER_ID,
      officeId: this.officeId,
      ts: Date.now(),
      payload,
    };

    const json = JSON.stringify(packet);

    if (this.bc) {
      try {
        this.bc.postMessage(packet);
      } catch {}
    }

    if (this.client && this.client.connected) {
      try {
        this.client.publish(this.topic, json, { qos: 0 });
      } catch {}
    }
  }

  public sendMove(x: number, y: number, facing: 'left' | 'right' | 'up' | 'down'): void {
    if (this.localState) {
      this.localState.x = x;
      this.localState.y = y;
      this.localState.facing = facing;
    }
    this.publish('move', {
      x,
      y,
      facing,
      nickname: this.localState?.nickname,
      appearance: this.localState?.appearance,
    });
  }

  public sendRename(nickname: string): void {
    if (this.localState) {
      this.localState.nickname = nickname;
    }
    this.publish('rename', { nickname });
  }

  public sendChat(msg: ChatMessage): void {
    this.publish('chat', msg);
  }

  public getPeerCount(): number {
    return this.peers.size;
  }

  public disconnect(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    if (this.unloadHandler && typeof window !== 'undefined') {
      window.removeEventListener('beforeunload', this.unloadHandler);
      this.unloadHandler = null;
    }

    if (this.bc || (this.client && this.client.connected)) {
      this.publish('leave', {});
    }

    if (this.bc) {
      try {
        this.bc.close();
      } catch {}
      this.bc = null;
    }
    if (this.client) {
      try {
        this.client.end(true);
      } catch {}
      this.client = null;
    }

    this.peers.clear();
    this.callbacks = null;
  }
}

export const realtimeMesh = new RealtimeMeshService();
