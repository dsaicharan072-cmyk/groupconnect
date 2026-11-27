// ============================================================
//  server/src/video/livekitProvider.ts
//  LiveKit cloud server provider using livekit-server-sdk
// ============================================================

import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { VideoProvider, TokenOptions } from './videoProvider';

export class LiveKitVideoProvider implements VideoProvider {
  private livekitUrl?: string;
  private apiKey?: string;
  private apiSecret?: string;
  private roomService?: RoomServiceClient;

  constructor(url?: string, apiKey?: string, apiSecret?: string) {
    this.livekitUrl = url || process.env.LIVEKIT_URL;
    this.apiKey = apiKey || process.env.LIVEKIT_API_KEY;
    this.apiSecret = apiSecret || process.env.LIVEKIT_API_SECRET;

    if (this.isConfigured()) {
      // RoomServiceClient takes the HTTP/HTTPS URL of LiveKit
      const httpUrl = this.livekitUrl!.replace(/^wss:\/\//i, 'https://').replace(/^ws:\/\//i, 'http://');
      this.roomService = new RoomServiceClient(httpUrl, this.apiKey!, this.apiSecret!);
    }
  }

  isConfigured(): boolean {
    return Boolean(this.livekitUrl && this.apiKey && this.apiSecret);
  }

  getLivekitUrl(): string | undefined {
    return this.livekitUrl;
  }

  async createToken(options: TokenOptions): Promise<string> {
    if (!this.isConfigured()) {
      throw new Error('LiveKit is not configured. Missing LIVEKIT_URL, LIVEKIT_API_KEY, or LIVEKIT_API_SECRET.');
    }

    const at = new AccessToken(this.apiKey!, this.apiSecret!, {
      identity: options.identity,
      name: options.name,
      ttl: options.ttlSeconds ? `${options.ttlSeconds}s` : '10m',
    });

    at.addGrant({
      roomJoin: true,
      room: options.roomName,
      canPublish: true,
      canSubscribe: true,
    });

    return await at.toJwt();
  }

  async removeParticipant(roomName: string, identity: string): Promise<void> {
    if (!this.roomService) return;
    try {
      await this.roomService.removeParticipant(roomName, identity);
    } catch (err: any) {
      // Participant might have already left or disconnected
      console.warn(`[LiveKit] removeParticipant (${identity} from ${roomName}): ${err?.message || err}`);
    }
  }
}
