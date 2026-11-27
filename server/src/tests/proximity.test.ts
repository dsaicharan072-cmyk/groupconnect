import { chebyshevDistance, getProximityPlayers } from '../game/proximity';
import { PlayerState, PROXIMITY_TILES } from '../shared/types';

describe('chebyshevDistance', () => {
  test('same position returns 0', () => {
    expect(chebyshevDistance(5, 5, 5, 5)).toBe(0);
  });

  test('cardinal neighbor returns 1', () => {
    expect(chebyshevDistance(5, 5, 6, 5)).toBe(1);
    expect(chebyshevDistance(5, 5, 5, 6)).toBe(1);
  });

  test('diagonal neighbor returns 1', () => {
    expect(chebyshevDistance(5, 5, 6, 6)).toBe(1);
    expect(chebyshevDistance(5, 5, 4, 4)).toBe(1);
  });

  test('far players return correct distance', () => {
    expect(chebyshevDistance(0, 0, 3, 1)).toBe(3);
    expect(chebyshevDistance(0, 0, 10, 10)).toBe(10);
  });
});

function makePlayer(id: string, x: number, y: number): PlayerState {
  return {
    id,
    nickname: id,
    x,
    y,
    facing: 'right',
    officeId: 'default',
    appearance: {
      body: 'male',
      skin: 'ivory',
      hair: 'short',
      hairColor: 'brown',
      outfit: 'outfit_blue_tshirt_jeans',
    },
  };
}

describe('getProximityPlayers', () => {
  test('returns only players within PROXIMITY_TILES', () => {
    const me = makePlayer('me', 10, 10);
    const players = new Map<string, PlayerState>([
      ['me', me],
      ['near1', makePlayer('near1', 11, 10)],     // dist 1
      ['near2', makePlayer('near2', 10, 12)],     // dist 2 — exactly on boundary
      ['far1', makePlayer('far1', 13, 10)],       // dist 3 — outside
      ['far2', makePlayer('far2', 20, 20)],       // way out
    ]);

    const nearby = getProximityPlayers(me, players);
    const ids = nearby.map(n => n.id);
    expect(ids).toContain('near1');
    expect(ids).toContain('near2');
    expect(ids).not.toContain('far1');
    expect(ids).not.toContain('far2');
    expect(ids).not.toContain('me');
  });

  test('result sorted by distance ascending', () => {
    const me = makePlayer('me', 0, 0);
    const players = new Map<string, PlayerState>([
      ['me', me],
      ['p2', makePlayer('p2', 0, 2)],
      ['p1', makePlayer('p1', 0, 1)],
    ]);
    const nearby = getProximityPlayers(me, players);
    expect(nearby[0].distance).toBeLessThanOrEqual(nearby[1].distance);
  });

  test('respects PROXIMITY_TILES constant', () => {
    const me = makePlayer('me', 0, 0);
    const players = new Map<string, PlayerState>([
      ['me', me],
      [`p_boundary`, makePlayer('p_boundary', PROXIMITY_TILES, 0)],
      [`p_outside`, makePlayer('p_outside', PROXIMITY_TILES + 1, 0)],
    ]);
    const nearby = getProximityPlayers(me, players);
    expect(nearby.find(n => n.id === 'p_boundary')).toBeDefined();
    expect(nearby.find(n => n.id === 'p_outside')).toBeUndefined();
  });
});
