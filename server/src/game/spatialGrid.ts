// ============================================================
//  server/src/game/spatialGrid.ts
//  2D Spatial Hash Grid for high-performance proximity and AOI
//  Reduces O(N^2) neighbor checks to O(k) candidates
// ============================================================

export class SpatialGrid {
  readonly cellSize: number;
  // Key: "cellX:cellY" -> Set of playerIds
  private cells = new Map<string, Set<string>>();
  // playerId -> "cellX:cellY"
  private playerCells = new Map<string, string>();

  constructor(cellSize: number = 8) {
    this.cellSize = cellSize;
  }

  private getKey(x: number, y: number): string {
    const cx = Math.floor(x / this.cellSize);
    const cy = Math.floor(y / this.cellSize);
    return `${cx}:${cy}`;
  }

  insert(playerId: string, x: number, y: number): void {
    const key = this.getKey(x, y);
    this.playerCells.set(playerId, key);
    let cell = this.cells.get(key);
    if (!cell) {
      cell = new Set();
      this.cells.set(key, cell);
    }
    cell.add(playerId);
  }

  update(playerId: string, newX: number, newY: number): void {
    const oldKey = this.playerCells.get(playerId);
    const newKey = this.getKey(newX, newY);
    if (oldKey === newKey) return;

    if (oldKey) {
      const oldCell = this.cells.get(oldKey);
      if (oldCell) {
        oldCell.delete(playerId);
        if (oldCell.size === 0) {
          this.cells.delete(oldKey);
        }
      }
    }

    this.playerCells.set(playerId, newKey);
    let newCell = this.cells.get(newKey);
    if (!newCell) {
      newCell = new Set();
      this.cells.set(newKey, newCell);
    }
    newCell.add(playerId);
  }

  remove(playerId: string): void {
    const key = this.playerCells.get(playerId);
    if (key) {
      const cell = this.cells.get(key);
      if (cell) {
        cell.delete(playerId);
        if (cell.size === 0) {
          this.cells.delete(key);
        }
      }
      this.playerCells.delete(playerId);
    }
  }

  /**
   * Returns all player IDs in the (2*cellRadius+1) x (2*cellRadius+1)
   * cells surrounding tile position (x, y).
   * For cellRadius = 1, queries the 9 adjacent cells.
   */
  getNearbyCandidateIds(x: number, y: number, cellRadius: number = 1): Set<string> {
    const cx = Math.floor(x / this.cellSize);
    const cy = Math.floor(y / this.cellSize);
    const result = new Set<string>();

    for (let dx = -cellRadius; dx <= cellRadius; dx++) {
      for (let dy = -cellRadius; dy <= cellRadius; dy++) {
        const key = `${cx + dx}:${cy + dy}`;
        const cell = this.cells.get(key);
        if (cell) {
          for (const id of cell) {
            result.add(id);
          }
        }
      }
    }

    return result;
  }

  getPlayerCell(playerId: string): string | undefined {
    return this.playerCells.get(playerId);
  }

  getCellCount(): number {
    return this.cells.size;
  }

  clear(): void {
    this.cells.clear();
    this.playerCells.clear();
  }
}

