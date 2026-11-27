// ============================================================
//  server/src/cluster.ts
//  Cluster runner for multi-core scaling (1000+ users)
//  Uses @socket.io/sticky for HTTP load balancing
//  and @socket.io/cluster-adapter for cross-worker messaging
// ============================================================

import cluster from 'cluster';
import http from 'http';
import os from 'os';
import { setupMaster, setupWorker } from '@socket.io/sticky';
import { createAdapter, setupPrimary } from '@socket.io/cluster-adapter';
import { createRealtimeServer } from './index';

const PORT = parseInt(process.env.PORT ?? '3001', 10);
const numWorkers = process.env.WORKERS
  ? parseInt(process.env.WORKERS, 10)
  : Math.min(os.cpus().length, 4);

if (cluster.isPrimary) {
  console.log(`\n======================================================`);
  console.log(` GroupConnect Realtime Cluster Master [PID: ${process.pid}]`);
  console.log(` Spawning ${numWorkers} worker processes for 1000+ user concurrency`);
  console.log(`======================================================\n`);

  const httpServer = http.createServer();

  // Route incoming TCP/HTTP connections to workers using sticky sessions
  setupMaster(httpServer, {
    loadBalancingMethod: 'least-connection',
  });

  // Setup inter-worker IPC routing for Socket.IO
  setupPrimary();

  cluster.setupPrimary({
    serialization: 'advanced',
  });

  httpServer.listen(PORT, () => {
    console.log(`[Cluster Master] Load balancer listening on http://localhost:${PORT}`);
  });

  for (let i = 0; i < numWorkers; i++) {
    cluster.fork();
  }

  cluster.on('exit', (worker, code, signal) => {
    console.warn(`[Cluster Master] Worker ${worker.process.pid} exited (${signal || code}). Respawning...`);
    cluster.fork();
  });
} else {
  // Worker process
  const { httpServer, io } = createRealtimeServer({
    adapter: createAdapter(),
  });

  // Attach socket.io instance to the sticky worker
  setupWorker(io);

  // Worker listens on random port provided by sticky master
  httpServer.listen(0, () => {
    console.log(`  └─ [Worker PID ${process.pid}] Online and processing real-time connections`);
  });
}

