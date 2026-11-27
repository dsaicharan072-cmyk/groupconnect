// ============================================================
//  server/src/tests/layoutDoors.test.ts
//  Unit tests for layoutDoors pure function
// ============================================================

import { layoutDoors, DoorSlot, OfficeSummary } from '../../../client/src/game/lobbyLayout';

describe('Lobby Door Layout', () => {
  const createMockSlots = (count = 12): DoorSlot[] => {
    return Array.from({ length: count }, (_, i) => ({
      slotIndex: i,
      x: 4 + (i % 6) * 4,
      y: 6 + Math.floor(i / 6) * 6,
      row: Math.floor(i / 6),
      col: i % 6,
    }));
  };

  it('handles empty offices gracefully', () => {
    const slots = createMockSlots(12);
    const result = layoutDoors([], slots);

    expect(result.placedDoors).toHaveLength(0);
    expect(result.overflowOffices).toHaveLength(0);
    expect(result.totalSlots).toBe(12);
    expect(result.hasOverflow).toBe(false);
  });

  it('places offices in most-recently-joined order', () => {
    const slots = createMockSlots(12);
    const offices: OfficeSummary[] = [
      { id: '1', name: 'Old Office', owner_id: 'u1', invite_code: 'code1', joined_at: '2026-01-01T00:00:00Z' },
      { id: '2', name: 'Newest Office', owner_id: 'u1', invite_code: 'code2', joined_at: '2026-03-01T00:00:00Z' },
      { id: '3', name: 'Middle Office', owner_id: 'u1', invite_code: 'code3', joined_at: '2026-02-01T00:00:00Z' },
    ];

    const result = layoutDoors(offices, slots);

    expect(result.placedDoors).toHaveLength(3);
    expect(result.placedDoors[0].office.name).toBe('Newest Office');
    expect(result.placedDoors[0].slotIndex).toBe(0);
    expect(result.placedDoors[1].office.name).toBe('Middle Office');
    expect(result.placedDoors[1].slotIndex).toBe(1);
    expect(result.placedDoors[2].office.name).toBe('Old Office');
    expect(result.placedDoors[2].slotIndex).toBe(2);
    expect(result.hasOverflow).toBe(false);
  });

  it('handles capacity overflow with 12 slots and 15 offices', () => {
    const slots = createMockSlots(12);
    const offices: OfficeSummary[] = Array.from({ length: 15 }, (_, i) => ({
      id: `off-${i}`,
      name: `Office ${i + 1}`,
      owner_id: 'u1',
      invite_code: `code-${i}`,
      joined_at: new Date(2026, 0, i + 1).toISOString(),
    }));

    const result = layoutDoors(offices, slots);

    expect(result.totalSlots).toBe(12);
    expect(result.placedDoors).toHaveLength(12);
    expect(result.overflowOffices).toHaveLength(3);
    expect(result.hasOverflow).toBe(true);

    // Newest placed first
    expect(result.placedDoors[0].office.id).toBe('off-14');
    expect(result.overflowOffices[0].id).toBe('off-2');
    expect(result.overflowOffices[2].id).toBe('off-0');
  });

  it('handles empty slots safely', () => {
    const offices: OfficeSummary[] = [
      { id: '1', name: 'Office', owner_id: 'u1', invite_code: 'c', joined_at: '2026-01-01' },
    ];
    const result = layoutDoors(offices, []);
    expect(result.placedDoors).toHaveLength(0);
    expect(result.overflowOffices).toHaveLength(1);
    expect(result.hasOverflow).toBe(true);
  });
});
