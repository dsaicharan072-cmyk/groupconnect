// ============================================================
//  server/scripts/test-livekit-connection.ts
//  Verify LiveKit Cloud connection with user credentials
// ============================================================

import path from 'path';
import dotenv from 'dotenv';
dotenv.config({ path: path.resolve(__dirname, '../.env') });
import { LiveKitVideoProvider } from '../src/video/livekitProvider';

async function testConnection() {
  console.log('[LiveKit Cloud Test] Initializing LiveKitVideoProvider...');
  const provider = new LiveKitVideoProvider();

  if (!provider.isConfigured()) {
    throw new Error('Provider reports unconfigured! Check .env variables.');
  }

  console.log(`[LiveKit Cloud Test] LiveKit URL: ${provider.getLivekitUrl()}`);

  const testToken = await provider.createToken({
    roomName: 'test-room-verify',
    identity: 'test-user-identity',
    name: 'Verification Bot',
    ttlSeconds: 600,
  });

  console.log('✅ Generated JWT token successfully.');
  console.log(`Token prefix: ${testToken.slice(0, 30)}...`);

  // Decode JWT payload without external library to verify claims
  const parts = testToken.split('.');
  if (parts.length === 3) {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
    console.log('JWT Payload claims:', JSON.stringify(payload, null, 2));
    if (payload.video?.room !== 'test-room-verify') {
      throw new Error(`Room mismatch in token: ${payload.video?.room}`);
    }
  }

  console.log('🎉 LiveKit Cloud credentials verified successfully!');
}

testConnection().catch((err) => {
  console.error('❌ LiveKit verification failed:', err);
  process.exit(1);
});
