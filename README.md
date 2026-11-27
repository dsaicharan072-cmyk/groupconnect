# GroupConnect

A multiplayer 2D virtual office for the web, inspired by Gather.town. Walk around as a customizable character, see your colleagues in real time, and chat or video-call people nearby.

Built with **React + TypeScript + Vite** on the client, **Phaser 3** for the 2D world, and **Node.js + Socket.IO** on the server.

---

## Quick Start

### Prerequisites
- Node.js ≥ 18
- npm ≥ 9

### Install

```bash
cd groupconnect
npm run install:all
```

This installs dependencies for the root workspace, the client, and the server.

### Run in Development

```bash
npm run dev
```

This starts both the server (port 3001) and the client (port 5173) concurrently.

Open [http://localhost:5173](http://localhost:5173) in your browser (or two browser windows to test multiplayer).

### Run in High-Scale Cluster Mode (Multi-Core Scaling for 1000+ Users)

```bash
npm run dev:cluster
```

Spawns worker processes across your CPU cores with `@socket.io/sticky` session balancing and `@socket.io/cluster-adapter` for IPC messaging.

### Run Scalability Verification Benchmark (1,000 Concurrent Bots)

```bash
npm run test:scale
```

Simulates 1,000 concurrent bot connections, joins rooms, performs high-frequency movements, and benchmarks `SpatialGrid` $O(k)$ queries and dirty-checking.

---

## Project Structure

```
groupconnect/
├── client/                  # React + Vite + Phaser frontend
│   ├── src/
│   │   ├── components/      # React UI (JoinScreen, Game, HUD, VirtualJoystick)
│   │   ├── game/            # Phaser scenes, map data, collision, renderers
│   │   ├── services/        # Socket.IO client service
│   │   ├── shared/          # Shared types (mirrored from server)
│   │   └── styles/          # Component CSS files
│   └── .env.example
│
├── server/                  # Node.js + Socket.IO backend
│   ├── src/
│   │   ├── game/            # OfficeRoom manager, proximity utility
│   │   ├── shared/          # Canonical shared types + constants
│   │   ├── socket/          # Socket event handlers
│   │   └── tests/           # Unit tests (Jest)
│   └── .env.example
│
└── package.json             # Root scripts (dev, test, build)
```

---

## Environment Variables

### Server (`server/.env`)
Copy `server/.env.example` → `server/.env`:
```
PORT=3001
CLIENT_ORIGIN=http://localhost:5173
```

### Client (`client/.env.local`)
Copy `client/.env.example` → `client/.env.local`:
```
VITE_SERVER_URL=http://localhost:3001
```

---

## Controls

| Input | Action |
|-------|--------|
| Arrow keys / WASD | Move character |
| On-screen D-pad | Move (touch/pointer) |

---

## Running Tests

```bash
npm test
```

Tests cover collision detection and the proximity-player utility.

---

## What's Built

### Phase 1 — Single-Player Office ✅
- Full office map: main open area, conference room, desks, plants, bookshelves, water cooler
- Code-drawn tiles — no external assets required
- Original bean-shaped character with walking animation, left/right flipping
- Keyboard movement + on-screen D-pad
- Wall and furniture collision (tile-based)
- Camera follows the player with smooth lerp

### Phase 2 — Multiplayer ✅
- Join screen: enter nickname, customize skin/outfit/hair/gender with live preview
- Appearance saved to localStorage between visits
- Socket.IO server with per-office room isolation
- Real-time position sync (~12 updates/sec, only on change)
- Remote player interpolation for smooth movement
- Nicknames displayed above all characters
- Online count in HUD
- Proximity detection (2-tile Chebyshev radius) with nearby-players panel
- Clean join/leave handling

---

## Upcoming Phases

### Phase 3 — Supabase Accounts & Profiles 🚀 (In Progress)
- Supabase client integration for React and Node.js
- Sign Up & Sign In with Email & Password + Cloud Profile sync
- Profiles table schema with automatic trigger on new user signup
- Nickname and appearance persisted to Supabase and synced across sessions
- Graceful offline / guest mode with localStorage persistence

### Supabase Setup Instructions
1. Your project URL is configured: `https://wufanmqptccwcumhtidl.supabase.co`
2. **Run the SQL Migration:**
   Open the Supabase SQL Editor and execute the script in [`supabase/schema.sql`](file:///Users/draksharapusaicharan/Desktop/projects/groupconnect/supabase/schema.sql).
3. **Add API Keys:**
   - In `client/.env.local`: set `VITE_SUPABASE_ANON_KEY=<your-anon-public-key>`
   - In `server/.env`: set `SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>` (optional)

---

## Tech Stack

- **Client:** React 19, TypeScript, Vite 8, Phaser 3, Socket.IO Client
- **Server:** Node.js, Express, Socket.IO, TypeScript
- **Future:** Supabase (auth + DB), LiveKit (video), Capacitor (Android)

---

## License

Personal project — all rights reserved.
