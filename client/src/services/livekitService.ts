// ============================================================
//  client/src/services/livekitService.ts
//  LiveKit WebRTC client service using livekit-client
// ============================================================

import {
  Room,
  RoomEvent,
  Track,
  createLocalTracks,
  LocalAudioTrack,
  LocalVideoTrack,
  ConnectionState,
  Participant,
} from 'livekit-client';
import { getSocket } from './socket';

export interface VideoParticipantInfo {
  identity: string;
  name: string;
  isLocal: boolean;
  isSpeaking: boolean;
  isMuted: boolean;
  videoTrack?: MediaStreamTrack;
  audioTrack?: MediaStreamTrack;
}

export type VideoStateListener = (participants: VideoParticipantInfo[]) => void;
export type ConnectionStateListener = (state: ConnectionState) => void;

class LiveKitService {
  private room: Room | null = null;
  private localAudioTrack: LocalAudioTrack | null = null;
  private localVideoTrack: LocalVideoTrack | null = null;
  private participantsMap = new Map<string, VideoParticipantInfo>();

  private videoListeners = new Set<VideoStateListener>();
  private connectionListeners = new Set<ConnectionStateListener>();

  public micPermission: 'prompt' | 'granted' | 'denied' = 'prompt';
  public camPermission: 'prompt' | 'granted' | 'denied' = 'prompt';
  public connectionState: ConnectionState = ConnectionState.Disconnected;

  constructor() {
    this.updatePermissionStates();
  }

  async updatePermissionStates(): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      try {
        const micQ = await navigator.permissions.query({ name: 'microphone' as any });
        this.micPermission = micQ.state;
        micQ.onchange = () => {
          this.micPermission = micQ.state;
        };
      } catch {}
      try {
        const camQ = await navigator.permissions.query({ name: 'camera' as any });
        this.camPermission = camQ.state;
        camQ.onchange = () => {
          this.camPermission = camQ.state;
        };
      } catch {}
    }
  }

  isSecure(): boolean {
    if (typeof window === 'undefined') return true;
    return (
      window.isSecureContext ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1'
    );
  }

  async getPreviewStream(video: boolean, audio: boolean): Promise<MediaStream | null> {
    if (!this.isSecure()) {
      throw new Error('Camera and microphone require HTTPS or http://localhost');
    }
    try {
      return await navigator.mediaDevices.getUserMedia({
        video: video ? { width: 320, height: 240, frameRate: 15 } : false,
        audio: audio,
      });
    } catch (err: any) {
      if (err.name === 'NotAllowedError') {
        if (video) this.camPermission = 'denied';
        if (audio) this.micPermission = 'denied';
      }
      throw err;
    }
  }

  async connect(
    url: string,
    token: string,
    options: { micEnabled: boolean; cameraEnabled: boolean }
  ): Promise<Room> {
    if (!this.isSecure()) {
      throw new Error('Camera and microphone require HTTPS or http://localhost');
    }

    if (this.room) {
      await this.disconnect();
    }

    this.room = new Room({
      adaptiveStream: true,
      dynacast: true,
      stopLocalTrackOnUnpublish: true,
    });

    this.setupRoomEvents(this.room);

    this.connectionState = ConnectionState.Connecting;
    this.notifyConnectionState();

    try {
      await this.room.connect(url, token);
      this.connectionState = ConnectionState.Connected;
      this.notifyConnectionState();

      // Acquire and publish requested local tracks
      await this.publishInitialTracks(options.micEnabled, options.cameraEnabled);
      this.refreshParticipants();

      return this.room;
    } catch (err: any) {
      this.connectionState = ConnectionState.Disconnected;
      this.notifyConnectionState();
      throw err;
    }
  }

  private async publishInitialTracks(mic: boolean, cam: boolean): Promise<void> {
    if (!this.room) return;

    try {
      if (mic || cam) {
        const tracks = await createLocalTracks({
          audio: mic,
          video: cam ? { resolution: { width: 320, height: 240 } } : false,
        });

        for (const track of tracks) {
          if (track.kind === Track.Kind.Audio) {
            this.localAudioTrack = track as LocalAudioTrack;
            await this.room.localParticipant.publishTrack(track);
            this.micPermission = 'granted';
          } else if (track.kind === Track.Kind.Video) {
            this.localVideoTrack = track as LocalVideoTrack;
            await this.room.localParticipant.publishTrack(track);
            this.camPermission = 'granted';
          }
        }
      }
    } catch (err: any) {
      console.warn('[LiveKit] Track acquisition warning:', err.name, err.message);
      if (err.name === 'NotAllowedError') {
        if (mic) this.micPermission = 'denied';
        if (cam) this.camPermission = 'denied';
      }
      // Continue connection without audio/video if hardware or permission is blocked
    }
  }

  async setMicrophoneEnabled(enabled: boolean): Promise<boolean> {
    if (!this.room) return false;

    if (enabled) {
      if (!this.localAudioTrack) {
        try {
          const tracks = await createLocalTracks({ audio: true, video: false });
          const audioTrack = tracks.find((t) => t.kind === Track.Kind.Audio) as LocalAudioTrack;
          if (audioTrack) {
            this.localAudioTrack = audioTrack;
            await this.room.localParticipant.publishTrack(audioTrack);
            this.micPermission = 'granted';
          }
        } catch {
          return false;
        }
      } else {
        await this.localAudioTrack.unmute();
      }
      this.refreshParticipants();
      return true;
    } else {
      if (this.localAudioTrack) {
        await this.localAudioTrack.mute();
      }
      this.refreshParticipants();
      return false;
    }
  }

  async setCameraEnabled(enabled: boolean): Promise<boolean> {
    if (!this.room) return false;

    if (enabled) {
      if (!this.localVideoTrack) {
        try {
          const tracks = await createLocalTracks({
            video: { resolution: { width: 320, height: 240 } },
            audio: false,
          });
          const videoTrack = tracks.find((t) => t.kind === Track.Kind.Video) as LocalVideoTrack;
          if (videoTrack) {
            this.localVideoTrack = videoTrack;
            await this.room.localParticipant.publishTrack(videoTrack);
            this.camPermission = 'granted';
          }
        } catch {
          return false;
        }
      } else {
        await this.localVideoTrack.unmute();
      }
      this.refreshParticipants();
      return true;
    } else {
      if (this.localVideoTrack) {
        await this.localVideoTrack.mute();
      }
      this.refreshParticipants();
      return false;
    }
  }

  async disconnect(): Promise<void> {
    // 1. Release hardware tracks completely
    if (this.localAudioTrack) {
      try {
        this.localAudioTrack.stop();
      } catch {}
      this.localAudioTrack = null;
    }

    if (this.localVideoTrack) {
      try {
        this.localVideoTrack.stop();
      } catch {}
      this.localVideoTrack = null;
    }

    // 2. Disconnect room
    if (this.room) {
      try {
        await this.room.disconnect();
      } catch {}
      this.room = null;
    }

    this.connectionState = ConnectionState.Disconnected;
    this.participantsMap.clear();
    this.notifyConnectionState();
    this.notifyParticipants();

    // Reset speaking state broadcast
    const socket = getSocket();
    if (socket && socket.connected) {
      socket.emit('speaking:update', { isSpeaking: false });
    }
  }

  private setupRoomEvents(room: Room): void {
    room.on(RoomEvent.Connected, () => {
      this.connectionState = ConnectionState.Connected;
      this.notifyConnectionState();
      this.refreshParticipants();
    });

    room.on(RoomEvent.Disconnected, () => {
      this.connectionState = ConnectionState.Disconnected;
      this.notifyConnectionState();
      this.participantsMap.clear();
      this.notifyParticipants();
    });

    room.on(RoomEvent.Reconnecting, () => {
      this.connectionState = ConnectionState.Reconnecting;
      this.notifyConnectionState();
    });

    room.on(RoomEvent.Reconnected, () => {
      this.connectionState = ConnectionState.Connected;
      this.notifyConnectionState();
      this.refreshParticipants();
    });

    room.on(RoomEvent.ParticipantConnected, () => this.refreshParticipants());
    room.on(RoomEvent.ParticipantDisconnected, () => this.refreshParticipants());
    room.on(RoomEvent.TrackSubscribed, () => this.refreshParticipants());
    room.on(RoomEvent.TrackUnsubscribed, () => this.refreshParticipants());
    room.on(RoomEvent.TrackMuted, () => this.refreshParticipants());
    room.on(RoomEvent.TrackUnmuted, () => this.refreshParticipants());

    // Active Speaker detection
    room.on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
      const isLocalSpeaking = speakers.some((s) => s.isLocal);
      const socket = getSocket();
      if (socket && socket.connected) {
        socket.emit('speaking:update', { isSpeaking: isLocalSpeaking });
      }
      this.refreshParticipants();
    });
  }

  private refreshParticipants(): void {
    if (!this.room) return;

    this.participantsMap.clear();

    // Local participant
    const local = this.room.localParticipant;
    let localVideoMedia: MediaStreamTrack | undefined;
    let localAudioMedia: MediaStreamTrack | undefined;

    local.videoTrackPublications.forEach((pub) => {
      if (pub.track && !pub.isMuted) {
        localVideoMedia = pub.track.mediaStreamTrack;
      }
    });
    local.audioTrackPublications.forEach((pub) => {
      if (pub.track && !pub.isMuted) {
        localAudioMedia = pub.track.mediaStreamTrack;
      }
    });

    this.participantsMap.set(local.identity, {
      identity: local.identity,
      name: local.name || 'You',
      isLocal: true,
      isSpeaking: local.isSpeaking,
      isMuted: !this.localAudioTrack || this.localAudioTrack.isMuted,
      videoTrack: localVideoMedia,
      audioTrack: localAudioMedia,
    });

    // Remote participants
    this.room.remoteParticipants.forEach((p) => {
      let remoteVideo: MediaStreamTrack | undefined;
      let remoteAudio: MediaStreamTrack | undefined;

      p.videoTrackPublications.forEach((pub) => {
        if (pub.track && pub.isSubscribed && !pub.isMuted) {
          remoteVideo = pub.track.mediaStreamTrack;
        }
      });
      p.audioTrackPublications.forEach((pub) => {
        if (pub.track && pub.isSubscribed && !pub.isMuted) {
          remoteAudio = pub.track.mediaStreamTrack;
        }
      });

      this.participantsMap.set(p.identity, {
        identity: p.identity,
        name: p.name || 'Participant',
        isLocal: false,
        isSpeaking: p.isSpeaking,
        isMuted: !remoteAudio,
        videoTrack: remoteVideo,
        audioTrack: remoteAudio,
      });
    });

    this.notifyParticipants();
  }

  private notifyParticipants(): void {
    const list = Array.from(this.participantsMap.values());
    for (const listener of this.videoListeners) {
      listener(list);
    }
  }

  private notifyConnectionState(): void {
    for (const listener of this.connectionListeners) {
      listener(this.connectionState);
    }
  }

  onParticipantsChange(listener: VideoStateListener): () => void {
    this.videoListeners.add(listener);
    listener(Array.from(this.participantsMap.values()));
    return () => this.videoListeners.delete(listener);
  }

  onConnectionStateChange(listener: ConnectionStateListener): () => void {
    this.connectionListeners.add(listener);
    listener(this.connectionState);
    return () => this.connectionListeners.delete(listener);
  }

  setMockParticipants(list: VideoParticipantInfo[]): void {
    this.participantsMap.clear();
    for (const p of list) {
      this.participantsMap.set(p.identity, p);
    }
    this.notifyParticipants();
  }
}

export const livekitService = new LiveKitService();
if (typeof window !== 'undefined') {
  (window as any).livekitService = livekitService;
}
