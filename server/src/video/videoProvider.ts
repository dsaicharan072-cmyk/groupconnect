// ============================================================
//  server/src/video/videoProvider.ts
//  Interface for LiveKit and mock test providers
// ============================================================

export interface TokenOptions {
  roomName: string;
  identity: string;
  name: string;
  ttlSeconds?: number;
}

export interface VideoProvider {
  isConfigured(): boolean;
  getLivekitUrl(): string | undefined;
  createToken(options: TokenOptions): Promise<string>;
  removeParticipant(roomName: string, identity: string): Promise<void>;
}
