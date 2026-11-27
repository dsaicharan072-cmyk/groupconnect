import { SpatialGrid } from '../game/spatialGrid';

describe('SpatialGrid', () => {
  let grid: SpatialGrid;

  beforeEach(() => {
    grid = new SpatialGrid(8); // 8x8 tile cells
  });

  test('inserts and retrieves players in same cell', () => {
    grid.insert('p1', 2, 3);
    grid.insert('p2', 5, 7);

    const candidates = grid.getNearbyCandidateIds(2, 3, 0);
    expect(candidates.has('p1')).toBe(true);
    expect(candidates.has('p2')).toBe(true);
  });

  test('retrieves candidates from adjacent cells', () => {
    // p1 in cell (0, 0)
    grid.insert('p1', 2, 2);
    // p2 in adjacent cell (1, 0) at x=9, y=2
    grid.insert('p2', 9, 2);
    // p3 in far cell (5, 5) at x=40, y=40
    grid.insert('p3', 40, 40);

    const candidates = grid.getNearbyCandidateIds(2, 2, 1);
    expect(candidates.has('p1')).toBe(true);
    expect(candidates.has('p2')).toBe(true);
    expect(candidates.has('p3')).toBe(false);
  });

  test('updates player position across cell boundaries correctly', () => {
    grid.insert('p1', 2, 2);
    expect(grid.getPlayerCell('p1')).toBe('0:0');

    // Move p1 to (10, 10) in cell (1, 1)
    grid.update('p1', 10, 10);
    expect(grid.getPlayerCell('p1')).toBe('1:1');

    const oldCellCandidates = grid.getNearbyCandidateIds(2, 2, 0);
    expect(oldCellCandidates.has('p1')).toBe(false);

    const newCellCandidates = grid.getNearbyCandidateIds(10, 10, 0);
    expect(newCellCandidates.has('p1')).toBe(true);
  });

  test('removes player cleanly', () => {
    grid.insert('p1', 2, 2);
    expect(grid.getNearbyCandidateIds(2, 2, 0).has('p1')).toBe(true);

    grid.remove('p1');
    expect(grid.getNearbyCandidateIds(2, 2, 0).has('p1')).toBe(false);
    expect(grid.getPlayerCell('p1')).toBeUndefined();
  });
});

