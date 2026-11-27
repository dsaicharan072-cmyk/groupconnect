// ============================================================
//  client/src/game/lobbyLayout.ts
//  Pure door layout function mapping user offices to lobby door slots
// ============================================================

export interface OfficeSummary {
  id: string;
  name: string;
  owner_id: string;
  invite_code: string;
  joined_at: string;
  isOwner?: boolean;
}

export interface DoorSlot {
  slotIndex: number;
  x: number; // tile coordinate
  y: number; // tile coordinate
  row: number;
  col: number;
}

export interface PlacedDoor {
  slotIndex: number;
  x: number;
  y: number;
  office: OfficeSummary;
}

export interface DoorLayoutResult {
  placedDoors: PlacedDoor[];
  overflowOffices: OfficeSummary[];
  totalSlots: number;
  hasOverflow: boolean;
}

/**
 * Places office doors into available lobby door slots.
 * - Sorts offices by most recently joined first.
 * - Fills up to the maximum slot capacity (at least 12 slots).
 * - Offloads extra offices into `overflowOffices` for the notice board / page 2.
 */
export function layoutDoors(
  offices: OfficeSummary[],
  slots: DoorSlot[]
): DoorLayoutResult {
  if (!slots || slots.length === 0) {
    return {
      placedDoors: [],
      overflowOffices: [...offices],
      totalSlots: 0,
      hasOverflow: offices.length > 0,
    };
  }

  // Sort offices by most recently joined first
  const sortedOffices = [...offices].sort((a, b) => {
    const timeA = new Date(a.joined_at || 0).getTime();
    const timeB = new Date(b.joined_at || 0).getTime();
    return timeB - timeA;
  });

  // Sort slots in reading order by slotIndex
  const sortedSlots = [...slots].sort((a, b) => a.slotIndex - b.slotIndex);
  const capacity = sortedSlots.length;

  const placedDoors: PlacedDoor[] = [];
  const placedCount = Math.min(sortedOffices.length, capacity);

  for (let i = 0; i < placedCount; i++) {
    placedDoors.push({
      slotIndex: sortedSlots[i].slotIndex,
      x: sortedSlots[i].x,
      y: sortedSlots[i].y,
      office: sortedOffices[i],
    });
  }

  const overflowOffices = sortedOffices.slice(placedCount);

  return {
    placedDoors,
    overflowOffices,
    totalSlots: capacity,
    hasOverflow: overflowOffices.length > 0,
  };
}
