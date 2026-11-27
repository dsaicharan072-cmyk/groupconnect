// ============================================================
//  server/src/tests/serverAuth.test.ts
//  Unit tests verifying AuthProvider and membership authorization
// ============================================================

import { MockAuthProvider } from '../auth/mockAuth';
import { createRealtimeServer } from '../index';
import { io as ClientSocket, Socket as ClientSocketType } from 'socket.io-client';
import { Server as HttpServer } from 'http';

describe('Server Authentication & Membership Authorization', () => {
  let httpServer: HttpServer;
  let ioServer: any;
  let mockAuth: MockAuthProvider;
  let port: number;

  beforeAll((done) => {
    mockAuth = new MockAuthProvider();
    const serverBundle = createRealtimeServer(mockAuth);
    httpServer = serverBundle.httpServer;
    ioServer = serverBundle.io;

    httpServer.listen(0, () => {
      const address = httpServer.address();
      if (typeof address === 'object' && address) {
        port = address.port;
      }
      done();
    });
  });

  afterAll((done) => {
    ioServer.close();
    httpServer.close(done);
  });

  it('rejects socket connection without auth token', (done) => {
    const socket = ClientSocket(`http://localhost:${port}`, {
      transports: ['websocket'],
      auth: {},
    });

    socket.on('connect_error', (err) => {
      expect(err.message).toMatch(/Authentication error/);
      socket.close();
      done();
    });
  });

  it('rejects socket connection with invalid auth token', (done) => {
    const socket = ClientSocket(`http://localhost:${port}`, {
      transports: ['websocket'],
      auth: { token: 'invalid-token-xyz' },
    });

    socket.on('connect_error', (err) => {
      expect(err.message).toMatch(/Authentication error/);
      socket.close();
      done();
    });
  });

  it('connects successfully with valid auth token', (done) => {
    const socket = ClientSocket(`http://localhost:${port}`, {
      transports: ['websocket'],
      auth: { token: 'token-user-1' },
    });

    socket.on('connect', () => {
      expect(socket.connected).toBe(true);
      socket.close();
      done();
    });
  });

  it('rejects joining an office when user is NOT a member', (done) => {
    const socket = ClientSocket(`http://localhost:${port}`, {
      transports: ['websocket'],
      auth: { token: 'token-user-1' },
    });

    socket.on('connect', () => {
      // User-1 tries to join private office that they do not belong to
      const privateOfficeId = '11111111-2222-3333-4444-555555555555';

      socket.emit('player:join', { officeId: privateOfficeId }, (res: { ok: boolean; error?: string }) => {
        expect(res.ok).toBe(false);
        expect(res.error).toBe('You are not a member of this office.');
        socket.close();
        done();
      });
    });
  });

  it('allows joining an office when user is a verified member', (done) => {
    const allowedOfficeId = '22222222-3333-4444-5555-666666666666';
    mockAuth.addMembership('test-user-1', allowedOfficeId);

    const socket = ClientSocket(`http://localhost:${port}`, {
      transports: ['websocket'],
      auth: { token: 'token-user-1' },
    });

    socket.on('connect', () => {
      socket.emit('player:join', { officeId: allowedOfficeId }, (res: { ok: boolean; error?: string }) => {
        expect(res.ok).toBe(true);
        expect(res.error).toBeUndefined();
        socket.close();
        done();
      });
    });
  });
});
