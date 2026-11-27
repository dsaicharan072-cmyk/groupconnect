import { PROXIMITY_TILES, PlayerState, NearbyPlayer } from '../shared/types';

/**
 * Chebyshev distance between two tile positions.
 * This allows diagonal movement to have the same "reach" as cardinal.
 */
export function chebyshevDistance(
  ax: number, ay: number,
  bx: number, by: number
): number {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

/**
 * Given a reference player and a map of all players in the same office,
 * return the list of players within PROXIMITY_TILES Chebyshev distance.
 */
export function getProximityPlayers(
  player: PlayerState,
  allPlayers: Map<string, PlayerState>
): NearbyPlayer[] {
  const nearby: NearbyPlayer[] = [];

  for (const [id, other] of allPlayers) {
    if (id === player.id) continue;
    const dist = chebyshevDistance(player.x, player.y, other.x, other.y);
    if (dist <= PROXIMITY_TILES) {
      nearby.push({ id, nickname: other.nickname, distance: dist });
    }
  }

  // Sort by distance ascending
  nearby.sort((a, b) => a.distance - b.distance);
  return nearby;
}
