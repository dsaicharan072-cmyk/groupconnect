import { PlayerState, NearbyPlayer, PROXIMITY_TILES } from '../shared/types';
import { chebyshevDistance } from './proximity';
import { SpatialGrid } from './spatialGrid';

/**
 * OfficeRoom manages all players connected to one office.
 * Uses a 2D Spatial Hash Grid for high-performance proximity
 * queries and scalable broadcast throttling for 1000+ players.
 */
export class OfficeRoom {
  readonly id: string;
  private players: Map<string, PlayerState> = new Map();
  private grid: SpatialGrid = new SpatialGrid(8);
  private proximitySignatures: Map<string, string> = new Map();

  constructor(id: string) {
    this.id = id;
  }

  addPlayer(player: PlayerState): void {
    this.players.set(player.id, player);
    this.grid.insert(player.id, player.x, player.y);
  }

  removePlayer(id: string): void {
    this.players.delete(id);
    this.grid.remove(id);
    this.proximitySignatures.delete(id);
  }

  updatePlayer(
    id: string,
    x: number,
    y: number,
    facing: 'left' | 'right'
  ): boolean {
    const player = this.players.get(id);
    if (!player) return false;
    player.x = x;
    player.y = y;
    player.facing = facing;
    this.grid.update(id, x, y);
    return true;
  }

  getPlayer(id: string): PlayerState | undefined {
    return this.players.get(id);
  }

  getAllPlayers(): PlayerState[] {
    return Array.from(this.players.values());
  }

  getPlayersMap(): Map<string, PlayerState> {
    return this.players;
  }

  getCount(): number {
    return this.players.size;
  }

  getSpatialGrid(): SpatialGrid {
    return this.grid;
  }

  getNearbyPlayers(playerId: string): NearbyPlayer[] {
    const player = this.players.get(playerId);
    if (!player) return [];

    // Query candidates from spatial hash grid (O(k) where k << N)
    const candidates = this.grid.getNearbyCandidateIds(player.x, player.y, 1);
    const nearby: NearbyPlayer[] = [];

    for (const otherId of candidates) {
      if (otherId === playerId) continue;
      const other = this.players.get(otherId);
      if (!other) continue;
      const dist = chebyshevDistance(player.x, player.y, other.x, other.y);
      if (dist <= PROXIMITY_TILES) {
        nearby.push({ id: otherId, nickname: other.nickname, distance: dist });
      }
    }

    nearby.sort((a, b) => a.distance - b.distance);
    return nearby;
  }

  /**
   * Returns nearby players ONLY if the proximity list or distances changed
   * since last broadcast. Returns null if unchanged, skipping redundant network emits.
   */
  getNearbyPlayersIfChanged(playerId: string): NearbyPlayer[] | null {
    const nearby = this.getNearbyPlayers(playerId);
    const signature = nearby.map((p) => `${p.id}:${p.distance}`).join(',');
    const prev = this.proximitySignatures.get(playerId);

    if (prev === signature) {
      return null;
    }

    this.proximitySignatures.set(playerId, signature);
    return nearby;
  }
}

// ---- Registry -------------------------------------------------
const officeRooms = new Map<string, OfficeRoom>();

export function getOrCreateOffice(officeId: string): OfficeRoom {
  if (!officeRooms.has(officeId)) {
    officeRooms.set(officeId, new OfficeRoom(officeId));
  }
  return officeRooms.get(officeId)!;
}

export function getOffice(officeId: string): OfficeRoom | undefined {
  return officeRooms.get(officeId);
}

export function deleteOfficeIfEmpty(officeId: string): void {
  const room = officeRooms.get(officeId);
  if (room && room.getCount() === 0) {
    officeRooms.delete(officeId);
  }
}
