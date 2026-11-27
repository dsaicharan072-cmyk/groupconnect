// ============================================================
//  server/src/video/mockVideoProvider.ts
//  Mock video provider for unit and smoke tests
// ============================================================

import { VideoProvider, TokenOptions } from './videoProvider';

export class MockVideoProvider implements VideoProvider {
  public removedParticipants: Array<{ roomName: string; identity: string }> = [];
  public issuedTokens: Array<{ roomName: string; identity: string; token: string }> = [];
  private configured: boolean = true;
  private url: string = 'wss://mock.livekit.cloud';

  constructor(configured: boolean = true, url?: string) {
    this.configured = configured;
    if (url) this.url = url;
  }

  isConfigured(): boolean {
    return this.configured;
  }

  setConfigured(state: boolean): void {
    this.configured = state;
  }

  getLivekitUrl(): string | undefined {
    return this.configured ? this.url : undefined;
  }

  async createToken(options: TokenOptions): Promise<string> {
    if (!this.configured) {
      throw new Error('LiveKit is not configured. Missing credentials.');
    }
    const token = `mock-token-${options.roomName}-${options.identity}-${Date.now()}`;
    this.issuedTokens.push({ roomName: options.roomName, identity: options.identity, token });
    return token;
  }

  async removeParticipant(roomName: string, identity: string): Promise<void> {
    this.removedParticipants.push({ roomName, identity });
  }
}
